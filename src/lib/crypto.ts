import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function secretsDirectory(): string {
  return path.join(
    process.env.REPOSTUDIO_DATA_DIR?.trim() || path.join(process.cwd(), ".data"),
    "secrets"
  );
}

async function resolveEncryptionKey(): Promise<Buffer> {
  const envKey = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (envKey) {
    const decoded = Buffer.from(envKey, "base64");
    if (decoded.length !== 32) {
      throw new Error(
        "TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key."
      );
    }
    return decoded;
  }

  const dir = secretsDirectory();
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, "master.key");
  try {
    await writeFile(file, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readFile(file);
}

export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await resolveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export async function decryptSecret(payload: string): Promise<string> {
  const key = await resolveEncryptionKey();
  const data = Buffer.from(payload, "base64");
  if (data.length < 28) {
    throw new Error("Invalid encrypted secret payload.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    data.subarray(0, 12)
  );
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([
    decipher.update(data.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
