import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const dir = path.join(os.tmpdir(), `repostudio-tokens-test-${Date.now()}`);
process.env.REPOSTUDIO_DATA_DIR = dir;
process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");

describe("encrypted buffer_tokens and rotating OAuth refresh", () => {
  const originalFetch = globalThis.fetch;

  beforeAll(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    await fs.mkdir(dir, { recursive: true });
    const { sql } = await import("./db");
    await sql("select 1");
  }, 20000);

  afterAll(async () => {
    globalThis.fetch = originalFetch;
    await fs.rm(dir, { recursive: true, force: true });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("encrypts tokens in buffer_tokens and keeps plaintext out of app_store", async () => {
    const { getValidBufferAccessToken, saveBufferTokenState } = await import(
      "./buffer-tokens"
    );
    const { sql } = await import("./db");
    const { readStore } = await import("./store");

    await saveBufferTokenState({
      mode: "token",
      accessToken: "super_secret_personal_token",
      organizationName: "Darwin Workspace",
    });

    const store = await readStore();
    expect(store.bufferConnection.mode).toBe("token");
    expect(store.bufferConnection.accessToken).toBeUndefined();

    const rows = await sql<{ encrypted_access_token: string }>(
      "select encrypted_access_token from buffer_tokens where workspace_id = $1",
      ["main"]
    );
    expect(rows[0]?.encrypted_access_token).toBeTruthy();
    expect(rows[0]?.encrypted_access_token).not.toContain(
      "super_secret_personal_token"
    );

    const token = await getValidBufferAccessToken();
    expect(token).toBe("super_secret_personal_token");
  });

  it("serializes OAuth token refresh across concurrent callers", async () => {
    process.env.BUFFER_CLIENT_ID = "client_123";
    process.env.BUFFER_CLIENT_SECRET = "secret_456";

    const { getValidBufferAccessToken, saveBufferTokenState } = await import(
      "./buffer-tokens"
    );

    await saveBufferTokenState({
      mode: "oauth",
      accessToken: "expired_access",
      refreshToken: "single_use_refresh_1",
      expiresInSeconds: 10, // inside 60s refresh window
      organizationName: "OAuth Workspace",
    });

    let refreshCalls = 0;
    globalThis.fetch = vi.fn(async () => {
      refreshCalls += 1;
      await new Promise((r) => setTimeout(r, 40));
      return new Response(
        JSON.stringify({
          access_token: "fresh_access_2",
          refresh_token: "single_use_refresh_2",
          expires_in: 3600,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const [t1, t2, t3] = await Promise.all([
      getValidBufferAccessToken(),
      getValidBufferAccessToken(),
      getValidBufferAccessToken(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(t1).toBe("fresh_access_2");
    expect(t2).toBe("fresh_access_2");
    expect(t3).toBe("fresh_access_2");
  });
});
