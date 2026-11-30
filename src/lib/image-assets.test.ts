import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  deleteImageAsset,
  readImageAssetBytes,
  saveImageAsset,
} from "./image-assets";
import { readStore, writeStore } from "./store";

let dir: string;
let pngBytes: Buffer;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "repostudio-images-test-"));
  vi.stubEnv("REPOSTUDIO_DATA_DIR", dir);
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  pngBytes = await sharp({
    create: { width: 16, height: 16, channels: 3, background: { r: 20, g: 80, b: 160 } },
  })
    .png()
    .toBuffer();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("slide image asset storage", () => {
  it("stores, reads, and deletes normalized WebP locally when Supabase Storage is unset", async () => {
    const asset = await saveImageAsset(pngBytes, "sample.png", "image/png");
    expect(asset.mimeType).toBe("image/webp");
    expect(asset.width).toBe(16);
    expect(asset.height).toBe(16);

    const bytes = await readImageAssetBytes(asset.id);
    expect(bytes.byteLength).toBeGreaterThan(0);

    expect(await deleteImageAsset(asset.id)).toBe(true);
    await expect(readImageAssetBytes(asset.id)).rejects.toThrow();
  });

  it("uploads, reads, and deletes from Supabase Storage when configured", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-secret");
    vi.stubEnv("SUPABASE_IMAGE_BUCKET", "repostudio-media");

    const stored = new Map<string, Uint8Array>();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "POST") {
        stored.set(url, new Uint8Array(init?.body as Uint8Array));
        return new Response("{}", { status: 200 });
      }
      if (method === "GET") {
        const bytes = stored.get(url);
        return bytes
          ? new Response(Buffer.from(bytes), { status: 200 })
          : new Response("Not found", { status: 404 });
      }
      if (method === "DELETE") {
        stored.delete(url);
        return new Response("{}", { status: 200 });
      }
      return new Response("Method not allowed", { status: 405 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const asset = await saveImageAsset(pngBytes, "hosted.png", "image/png");
    const objectUrl = `https://example.supabase.co/storage/v1/object/repostudio-media/images/${asset.id}.webp`;
    expect(stored.has(objectUrl)).toBe(true);

    const fetched = await readImageAssetBytes(asset.id);
    expect(fetched.byteLength).toBe(asset.sizeBytes);

    expect(await deleteImageAsset(asset.id)).toBe(true);
    expect(stored.has(objectUrl)).toBe(false);
  });

  it("refuses deleting an asset referenced as a saved draft background photo until unlinked", async () => {
    const asset = await saveImageAsset(pngBytes, "cover.png", "image/png");
    const store = await readStore();
    store.drafts.push({
      id: "draft-bg-1",
      title: "Cover draft",
      createdAt: "2026-11-30T00:00:00.000Z",
      updatedAt: "2026-11-30T00:00:00.000Z",
      sourcePost: {
        id: "post-1",
        rawText: "test",
        sourcePlatform: "instagram",
        brandVoice: "direct",
        targetAudience: "creators",
        ctaPreference: "save",
        createdAt: "2026-11-30T00:00:00.000Z",
      },
      idea: {
        id: "idea-1",
        angleType: "Angle",
        title: "Title",
        hook: "Hook",
        summary: "Summary",
        rationale: "Why",
        formatFit: { reel: 5, igCarousel: 9, liCarousel: 8 },
      },
      igCarousel: {
        platform: "instagram",
        title: "Deck",
        caption: "",
        hashtags: [],
        aspectRatio: "4:5",
        visualTemplateId: "minimal-light",
        brandHandle: "@darwinchan",
        writingStyle: { styleId: "educational" },
        slides: [
          {
            id: "s1",
            slideNumber: 1,
            role: "cover",
            headline: "Cover",
            body: "",
            visualDirection: "",
            surface: { kind: "photo", assetId: asset.id },
          },
        ],
      },
    });
    await writeStore(store);

    expect(await deleteImageAsset(asset.id)).toBe(false);

    store.drafts[0].igCarousel!.slides[0].surface = { kind: "inherit" };
    await writeStore(store);

    expect(await deleteImageAsset(asset.id)).toBe(true);
  });
});
