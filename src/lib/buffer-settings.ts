import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const bufferOAuthInput = z
  .object({
    clientId: z.string().trim().max(256).optional(),
    clientSecret: z.string().trim().max(512).optional(),
  })
  .strict();

type BufferOAuthInput = z.infer<typeof bufferOAuthInput>;

const storedSchema = z.object({
  clientId: z.string().min(1),
  secret: z.string().min(1),
});

function directory() {
  return path.join(
    process.env.REPOSTUDIO_DATA_DIR || path.join(process.cwd(), ".data"),
    "secrets"
  );
}

async function encryptionKey() {
  const dir = directory();
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, "master.key");
  try {
    await writeFile(file, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readFile(file);
}

async function readSaved() {
  let raw: string;
  try {
    raw = await readFile(path.join(directory(), "buffer.json"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const saved = storedSchema.parse(JSON.parse(raw));
  const data = Buffer.from(saved.secret, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    await readFile(path.join(directory(), "master.key")),
    data.subarray(0, 12)
  );
  decipher.setAuthTag(data.subarray(12, 28));
  const clientSecret = Buffer.concat([
    decipher.update(data.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
  return { clientId: saved.clientId, clientSecret };
}

/** Server-only credentials: never return clientSecret from an API route. */
export async function resolveBufferOAuthSettings() {
  const saved = await readSaved();
  const clientId = saved?.clientId || process.env.BUFFER_CLIENT_ID || "";
  const clientSecret =
    saved?.clientSecret || process.env.BUFFER_CLIENT_SECRET || "";
  const configured = Boolean(clientId && clientSecret);
  const source: "settings" | "environment" | "none" = saved
    ? "settings"
    : process.env.BUFFER_CLIENT_ID && process.env.BUFFER_CLIENT_SECRET
      ? "environment"
      : "none";
  return { clientId, clientSecret, configured, source };
}

export async function publicBufferOAuthSettings() {
  const { clientId, clientSecret, configured, source } =
    await resolveBufferOAuthSettings();
  return {
    configured,
    source,
    hasClientId: Boolean(clientId),
    clientIdPreview: clientId
      ? clientId.length > 8
        ? `${clientId.slice(0, 6)}…${clientId.slice(-4)}`
        : clientId
      : undefined,
    hasClientSecret: Boolean(clientSecret),
  };
}

export type PublicBufferOAuthSettings = Awaited<
  ReturnType<typeof publicBufferOAuthSettings>
>;

let writes: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const next = writes.then(operation, operation);
  writes = next.catch(() => {});
  return next;
}

export function saveBufferOAuthSettings(input: BufferOAuthInput) {
  return serialize(async () => {
    const checked = bufferOAuthInput.parse(input);
    const current = await resolveBufferOAuthSettings();
    const clientId = checked.clientId || current.clientId;
    const clientSecret = checked.clientSecret || current.clientSecret;
    if (!clientId || !clientSecret) {
      throw new Error("BUFFER_OAUTH_REQUIRED");
    }
    const key = await encryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(clientSecret, "utf8"),
      cipher.final(),
    ]);
    const secret = Buffer.concat([
      iv,
      cipher.getAuthTag(),
      encrypted,
    ]).toString("base64");
    const file = path.join(directory(), "buffer.json");
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify({ clientId, secret }), {
        flag: "wx",
        mode: 0o600,
      });
      await rename(temporary, file);
    } finally {
      await unlink(temporary).catch(() => {});
    }
    return publicBufferOAuthSettings();
  });
}

export function removeBufferOAuthSettings() {
  return serialize(async () => {
    try {
      await unlink(path.join(directory(), "buffer.json"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return publicBufferOAuthSettings();
  });
}
