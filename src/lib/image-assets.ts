import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { readStore, writeStore } from "./store";
import type { SlideImageAsset } from "./types";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export function imageAssetPath(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("Invalid image identifier.");
  return path.join(
    process.env.REPOSTUDIO_DATA_DIR?.trim() || path.join(process.cwd(), ".data"),
    "images",
    `${id}.webp`
  );
}

function supabaseStorageConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_IMAGE_BUCKET?.trim() || "repostudio-media";
  if (!url || !key) return null;
  return { url, key, bucket };
}

function storageObjectUrl(
  cfg: { url: string; bucket: string },
  id: string
): string {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("Invalid image identifier.");
  return `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/images/${id}.webp`;
}

async function uploadHostedImage(id: string, bytes: Buffer): Promise<void> {
  const cfg = supabaseStorageConfig();
  if (!cfg) return;
  const res = await fetch(storageObjectUrl(cfg, id), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.key}`,
      apikey: cfg.key,
      "Content-Type": "image/webp",
      "x-upsert": "true",
    },
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Hosted image upload failed (${res.status}): ${detail}`);
  }
}

async function deleteHostedImage(id: string): Promise<void> {
  const cfg = supabaseStorageConfig();
  if (!cfg) return;
  const res = await fetch(storageObjectUrl(cfg, id), {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${cfg.key}`,
      apikey: cfg.key,
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Hosted image delete failed (${res.status})`);
  }
}

export async function readImageAssetBytes(id: string): Promise<Buffer> {
  const cfg = supabaseStorageConfig();
  if (cfg) {
    const res = await fetch(storageObjectUrl(cfg, id), {
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        apikey: cfg.key,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
    if (res.status !== 404) {
      throw new Error(`Hosted image fetch failed (${res.status})`);
    }
  }
  return fs.readFile(imageAssetPath(id));
}

/** Decode and normalize to WebP; arbitrary MIME labels cannot introduce executable files. */
export async function saveImageAsset(
  bytes: Buffer,
  fileName: string,
  declaredMime: string
): Promise<SlideImageAsset> {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error("Images must be between 1 byte and 10 MB.");
  }
  if (!["image/png", "image/jpeg", "image/webp"].includes(declaredMime)) {
    throw new Error("Choose a PNG, JPEG, or WebP image.");
  }
  const decoded = sharp(bytes, { limitInputPixels: MAX_PIXELS, animated: false });
  const metadata = await decoded.metadata();
  if (!["png", "jpeg", "webp"].includes(metadata.format ?? "")) {
    throw new Error("Unsupported image contents.");
  }
  const result = await decoded
    .rotate()
    .resize({ width: 4096, height: 4096, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90 })
    .toBuffer({ resolveWithObject: true });

  const id = randomUUID();
  const asset: SlideImageAsset = {
    id,
    url: `/api/image-assets/${id}`,
    fileName: path.basename(fileName).slice(0, 180),
    mimeType: "image/webp",
    width: result.info.width,
    height: result.info.height,
    sizeBytes: result.data.length,
    createdAt: new Date().toISOString(),
  };

  const hosted = Boolean(supabaseStorageConfig());
  if (hosted) {
    await uploadHostedImage(id, result.data);
  } else {
    const target = imageAssetPath(id);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, result.data);
  }

  try {
    const store = await readStore();
    store.imageAssets = [...(store.imageAssets ?? []), asset];
    await writeStore(store);
  } catch (error) {
    if (hosted) {
      await deleteHostedImage(id).catch(() => undefined);
    } else {
      await fs.unlink(imageAssetPath(id)).catch(() => undefined);
    }
    throw error;
  }
  return asset;
}

export async function deleteImageAsset(id: string) {
  const store = await readStore();
  const used = store.drafts.some((d) =>
    [d.igCarousel, d.liCarousel].some((c) =>
      c?.slides.some(
        (s) =>
          (s.surface?.kind === "photo" && s.surface.assetId === id) ||
          s.media?.some((m) => m.assetId === id)
      )
    )
  );
  if (used) return false;

  // Delete binary before removing metadata so a failed delete stays recoverable.
  if (supabaseStorageConfig()) {
    await deleteHostedImage(id);
  }
  await fs.unlink(imageAssetPath(id)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });

  store.imageAssets = (store.imageAssets ?? []).filter((a) => a.id !== id);
  await writeStore(store);
  return true;
}
