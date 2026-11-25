import { resolveBufferOAuthSettings } from "./buffer-settings";
import { decryptSecret, encryptSecret } from "./crypto";
import { sql, withTransaction } from "./db";
import { readStore, updateBufferConnection } from "./store";
import type { BufferConnection } from "./types";

const DEFAULT_WORKSPACE_ID = "main";
const REFRESH_WINDOW_MS = 60_000;

interface BufferTokenRow {
  workspace_id: string;
  mode: BufferConnection["mode"];
  organization_name: string | null;
  encrypted_access_token: string | null;
  encrypted_refresh_token: string | null;
  expires_at: string | Date | null;
  connected_at: string | Date;
  updated_at: string | Date;
}

export class BufferTokenRefreshError extends Error {
  status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "BufferTokenRefreshError";
    this.status = status;
  }
}

function toIsoString(value: string | Date | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function isExpiringSoon(expiresAt: string | Date | null | undefined): boolean {
  const iso = toIsoString(expiresAt);
  if (!iso) return false;
  return Date.parse(iso) <= Date.now() + REFRESH_WINDOW_MS;
}

async function readTokenRow(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<BufferTokenRow | null> {
  try {
    const rows = await sql<BufferTokenRow>(
      `select workspace_id, mode, organization_name, encrypted_access_token,
              encrypted_refresh_token, expires_at, connected_at, updated_at
       from buffer_tokens
       where workspace_id = $1`,
      [workspaceId]
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function saveBufferTokenState(params: {
  workspaceId?: string;
  mode: BufferConnection["mode"];
  organizationName?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  connectedAt?: string;
}): Promise<BufferConnection> {
  const workspaceId = params.workspaceId ?? DEFAULT_WORKSPACE_ID;
  const connectedAt = params.connectedAt ?? new Date().toISOString();
  const expiresAt =
    typeof params.expiresInSeconds === "number" &&
    Number.isFinite(params.expiresInSeconds) &&
    params.expiresInSeconds > 0
      ? new Date(Date.now() + params.expiresInSeconds * 1000).toISOString()
      : null;

  const encryptedAccess = params.accessToken
    ? await encryptSecret(params.accessToken)
    : null;
  const encryptedRefresh = params.refreshToken
    ? await encryptSecret(params.refreshToken)
    : null;

  await sql(
    `insert into buffer_tokens (
       workspace_id, mode, organization_name, encrypted_access_token,
       encrypted_refresh_token, expires_at, connected_at, updated_at
     ) values ($1, $2, $3, $4, $5, $6, $7, now())
     on conflict (workspace_id) do update set
       mode = excluded.mode,
       organization_name = excluded.organization_name,
       encrypted_access_token = excluded.encrypted_access_token,
       encrypted_refresh_token = coalesce(excluded.encrypted_refresh_token, buffer_tokens.encrypted_refresh_token),
       expires_at = excluded.expires_at,
       connected_at = excluded.connected_at,
       updated_at = now()`,
    [
      workspaceId,
      params.mode,
      params.organizationName ?? null,
      encryptedAccess,
      encryptedRefresh,
      expiresAt,
      connectedAt,
    ]
  );

  // Keep non-secret metadata in app_store; never store plaintext tokens in app_store.data.
  return updateBufferConnection({
    mode: params.mode,
    organizationName: params.organizationName,
    connectedAt,
  });
}

export async function clearBufferTokenState(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<BufferConnection> {
  await sql(`delete from buffer_tokens where workspace_id = $1`, [workspaceId]).catch(
    () => undefined
  );
  return updateBufferConnection({ mode: "disconnected" });
}

export async function getBufferTokenSummary(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<{
  mode: BufferConnection["mode"];
  organizationName?: string;
  connectedAt?: string;
  hasToken: boolean;
  expiresAt?: string;
}> {
  const [row, store] = await Promise.all([readTokenRow(workspaceId), readStore()]);
  if (row) {
    return {
      mode: row.mode,
      organizationName: row.organization_name ?? undefined,
      connectedAt: toIsoString(row.connected_at),
      hasToken: Boolean(
        row.encrypted_access_token || process.env.BUFFER_ACCESS_TOKEN
      ),
      expiresAt: toIsoString(row.expires_at),
    };
  }
  return {
    mode: store.bufferConnection.mode,
    organizationName: store.bufferConnection.organizationName,
    connectedAt: store.bufferConnection.connectedAt,
    hasToken: Boolean(
      store.bufferConnection.accessToken || process.env.BUFFER_ACCESS_TOKEN
    ),
  };
}

async function refreshOAuthTokenWithLock(
  workspaceId: string
): Promise<string> {
  return withTransaction(async (query) => {
    const rows = await query<BufferTokenRow>(
      `select workspace_id, mode, organization_name, encrypted_access_token,
              encrypted_refresh_token, expires_at, connected_at, updated_at
       from buffer_tokens
       where workspace_id = $1
       for update`,
      [workspaceId]
    );
    const row = rows[0];
    if (!row || row.mode !== "oauth") {
      throw new BufferTokenRefreshError(
        "Buffer OAuth connection not found. Reconnect Buffer in Settings.",
        401
      );
    }

    if (row.encrypted_access_token && !isExpiringSoon(row.expires_at)) {
      return decryptSecret(row.encrypted_access_token);
    }

    if (!row.encrypted_refresh_token) {
      if (row.encrypted_access_token) {
        return decryptSecret(row.encrypted_access_token);
      }
      throw new BufferTokenRefreshError(
        "Buffer OAuth session expired. Reconnect Buffer in Settings.",
        401
      );
    }

    const oauth = await resolveBufferOAuthSettings();
    if (!oauth.configured) {
      throw new BufferTokenRefreshError(
        "Buffer OAuth client credentials are not configured.",
        401
      );
    }

    const refreshToken = await decryptSecret(row.encrypted_refresh_token);
    const form = new URLSearchParams();
    form.append("grant_type", "refresh_token");
    form.append("refresh_token", refreshToken);
    form.append("client_id", oauth.clientId);
    form.append("client_secret", oauth.clientSecret);

    let res: Response;
    try {
      res = await fetch("https://auth.buffer.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new BufferTokenRefreshError(
        "Could not reach Buffer OAuth token endpoint to refresh access.",
        502
      );
    }

    if (!res.ok) {
      throw new BufferTokenRefreshError(
        "Buffer OAuth session expired or was revoked. Reconnect Buffer in Settings.",
        401
      );
    }

    const tokenData = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!tokenData.access_token) {
      throw new BufferTokenRefreshError(
        "Buffer OAuth refresh returned no access token. Reconnect Buffer in Settings.",
        401
      );
    }

    const nextEncryptedAccess = await encryptSecret(tokenData.access_token);
    const nextEncryptedRefresh = tokenData.refresh_token
      ? await encryptSecret(tokenData.refresh_token)
      : row.encrypted_refresh_token;
    const nextExpiresAt =
      typeof tokenData.expires_in === "number" &&
      Number.isFinite(tokenData.expires_in) &&
      tokenData.expires_in > 0
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null;

    await query(
      `update buffer_tokens
       set encrypted_access_token = $2,
           encrypted_refresh_token = $3,
           expires_at = $4,
           updated_at = now()
       where workspace_id = $1`,
      [workspaceId, nextEncryptedAccess, nextEncryptedRefresh, nextExpiresAt]
    );

    return tokenData.access_token;
  });
}

export async function getValidBufferAccessToken(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<string | undefined> {
  const row = await readTokenRow(workspaceId);
  if (row) {
    if (row.mode === "demo") {
      return undefined;
    }
    if (row.mode === "disconnected") {
      return process.env.BUFFER_ACCESS_TOKEN || undefined;
    }
    if (row.mode === "token") {
      if (row.encrypted_access_token) {
        return decryptSecret(row.encrypted_access_token);
      }
      return process.env.BUFFER_ACCESS_TOKEN || undefined;
    }
    if (row.mode === "oauth") {
      if (row.encrypted_access_token && !isExpiringSoon(row.expires_at)) {
        return decryptSecret(row.encrypted_access_token);
      }
      return refreshOAuthTokenWithLock(workspaceId);
    }
  }

  // Fallback for legacy app_store.data rows before buffer_tokens was populated.
  const store = await readStore();
  if (store.bufferConnection.mode === "demo") {
    return undefined;
  }
  if (
    (store.bufferConnection.mode === "oauth" ||
      store.bufferConnection.mode === "token") &&
    store.bufferConnection.accessToken
  ) {
    return store.bufferConnection.accessToken;
  }
  return process.env.BUFFER_ACCESS_TOKEN || undefined;
}
