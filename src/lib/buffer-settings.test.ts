import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import {
  publicBufferOAuthSettings,
  removeBufferOAuthSettings,
  resolveBufferOAuthSettings,
  saveBufferOAuthSettings,
} from "./buffer-settings";
import { GET, PUT, DELETE } from "@/app/api/settings/buffer/route";
import { requireViewer } from "./viewer";

vi.mock("./viewer", () => ({ requireViewer: vi.fn(async () => null) }));

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "repostudio-buffer-settings-"));
  vi.stubEnv("REPOSTUDIO_DATA_DIR", dir);
  vi.stubEnv("BUFFER_CLIENT_ID", "");
  vi.stubEnv("BUFFER_CLIENT_SECRET", "");
  vi.mocked(requireViewer).mockResolvedValue(null);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

function request(method: string, body?: unknown, origin = "http://localhost:3100") {
  return new NextRequest("http://localhost:3100/api/settings/buffer", {
    method,
    headers: { "Content-Type": "application/json", Origin: origin },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Buffer OAuth settings", () => {
  it("encrypts saved clientSecret, never returns it publicly, and preserves it when only clientId updates", async () => {
    const saved = await saveBufferOAuthSettings({
      clientId: "client-1234567890",
      clientSecret: "super-secret-value",
    });
    expect(saved.configured).toBe(true);
    expect(saved.source).toBe("settings");
    expect(JSON.stringify(saved)).not.toContain("super-secret-value");
    expect(await readFile(path.join(dir, "secrets/buffer.json"), "utf8")).not.toContain(
      "super-secret-value"
    );
    expect((await resolveBufferOAuthSettings()).clientSecret).toBe("super-secret-value");

    await saveBufferOAuthSettings({ clientId: "client-updated-9999", clientSecret: "" });
    const resolved = await resolveBufferOAuthSettings();
    expect(resolved.clientId).toBe("client-updated-9999");
    expect(resolved.clientSecret).toBe("super-secret-value");

    await removeBufferOAuthSettings();
    expect((await publicBufferOAuthSettings()).configured).toBe(false);
  });

  it("restores environment fallback after removing saved settings and enforces route guards", async () => {
    vi.stubEnv("BUFFER_CLIENT_ID", "env-client-id-1234");
    vi.stubEnv("BUFFER_CLIENT_SECRET", "env-client-secret");

    await saveBufferOAuthSettings({
      clientId: "saved-client-id",
      clientSecret: "saved-secret",
    });
    expect((await publicBufferOAuthSettings()).source).toBe("settings");

    const delRes = await DELETE(request("DELETE"));
    expect(delRes.status).toBe(200);
    const delBody = await delRes.json();
    expect(delBody.source).toBe("environment");
    expect(delBody.configured).toBe(true);

    const badOrigin = await PUT(
      request("PUT", { clientId: "a", clientSecret: "b" }, "https://evil.example")
    );
    expect(badOrigin.status).toBe(403);

    const getRes = await GET(request("GET"));
    expect(getRes.status).toBe(200);
  });
});
