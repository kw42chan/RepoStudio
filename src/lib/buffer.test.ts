import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const dir = path.join(os.tmpdir(), `repostudio-buffer-test-${Date.now()}`);
process.env.REPOSTUDIO_DATA_DIR = dir;

describe("Buffer GraphQL and local queue integration", () => {
  const originalFetch = globalThis.fetch;

  beforeAll(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    await fs.mkdir(dir, { recursive: true });
    const { readStore } = await import("./store");
    await readStore();
  }, 20000);

  afterAll(async () => {
    globalThis.fetch = originalFetch;
    await fs.rm(dir, { recursive: true, force: true });
  });

  beforeEach(() => {
    delete process.env.BUFFER_ACCESS_TOKEN;
    delete process.env.BUFFER_API_URL;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("persists demo scheduled posts and returns them from listBufferPosts", async () => {
    const { updateBufferConnection } = await import("./store");
    const { listBufferPosts, scheduleBufferPost } = await import("./buffer");

    await updateBufferConnection({
      mode: "demo",
      organizationName: "Demo Buffer Workspace",
      connectedAt: new Date().toISOString(),
    });

    const scheduledAt = "2026-12-01T10:30:00.000Z";
    const { post, isMock } = await scheduleBufferPost({
      format: "li_carousel",
      channelId: "mock-li-1",
      text: "LinkedIn carousel caption for demo queue",
      mode: "customScheduled",
      scheduledAt,
    });

    expect(isMock).toBe(true);
    expect(post.status).toBe("scheduled");
    expect(post.scheduledAt).toBe(scheduledAt);

    const listed = await listBufferPosts();
    expect(listed.isMock).toBe(true);
    expect(listed.posts.some((item) => item.id === post.id)).toBe(true);
  });

  it("uses Buffer GraphQL API for live tokens to list channels, schedule posts, and list scheduled posts", async () => {
    const { updateBufferConnection } = await import("./store");
    const { listBufferChannels, listBufferPosts, scheduleBufferPost } =
      await import("./buffer");

    await updateBufferConnection({
      mode: "token",
      accessToken: "buf_live_secret_token",
      organizationName: "Darwin Workspace",
      connectedAt: new Date().toISOString(),
    });

    const requests: Array<{
      url: string;
      auth: string | null;
      body: { query: string; variables?: Record<string, unknown> };
    }> = [];

    globalThis.fetch = vi.fn(async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body || "{}")) as {
        query: string;
        variables?: Record<string, unknown>;
      };
      requests.push({ url, auth: headers.get("Authorization"), body });

      if (body.query.includes("GetOrganizations")) {
        return new Response(
          JSON.stringify({
            data: {
              account: {
                organizations: [{ id: "org-1", name: "Darwin Workspace" }],
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (body.query.includes("GetChannels")) {
        return new Response(
          JSON.stringify({
            data: {
              channels: [
                {
                  id: "ch-li-1",
                  name: "darwinchan",
                  displayName: "Darwin Chan (LinkedIn)",
                  service: "linkedin",
                  timezone: "Asia/Hong_Kong",
                },
                {
                  id: "ch-x-1",
                  name: "ignored",
                  displayName: "Ignored X",
                  service: "twitter",
                  timezone: "UTC",
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (body.query.includes("CreatePost")) {
        return new Response(
          JSON.stringify({
            data: {
              createPost: {
                post: {
                  id: "buf-post-99",
                  text: "Shipped LinkedIn carousel",
                  dueAt: "2026-12-02T09:00:00.000Z",
                  status: "scheduled",
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (body.query.includes("GetPosts")) {
        return new Response(
          JSON.stringify({
            data: {
              posts: {
                edges: [
                  {
                    node: {
                      id: "buf-post-99",
                      text: "Shipped LinkedIn carousel",
                      dueAt: "2026-12-02T09:00:00.000Z",
                      createdAt: "2026-11-25T05:00:00.000Z",
                      channelId: "ch-li-1",
                      status: "scheduled",
                    },
                  },
                ],
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not found", { status: 404 });
    }) as typeof fetch;

    const { channels, isMock: channelsMock } = await listBufferChannels();
    expect(channelsMock).toBe(false);
    expect(channels).toHaveLength(1);
    expect(channels[0]).toMatchObject({
      id: "ch-li-1",
      service: "linkedin",
      formattedUsername: "Darwin Chan (LinkedIn)",
      isMock: false,
    });

    const { post, isMock: scheduleMock } = await scheduleBufferPost({
      format: "li_carousel",
      channelId: "ch-li-1",
      text: "Shipped LinkedIn carousel",
      mediaUrl: "/api/uploads/local.png",
      publicOrigin: "http://localhost:3100",
      mode: "customScheduled",
      scheduledAt: "2026-12-02T09:00:00.000Z",
    });

    expect(scheduleMock).toBe(false);
    expect(post.id).toBe("buf-post-99");
    expect(post.status).toBe("scheduled");

    const createCall = requests.find((r) => r.body.query.includes("CreatePost"));
    expect(createCall?.url).toBe("https://api.buffer.com");
    expect(createCall?.auth).toBe("Bearer buf_live_secret_token");
    expect(createCall?.body.variables?.input).toEqual({
      channelId: "ch-li-1",
      text: "Shipped LinkedIn carousel",
      schedulingType: "automatic",
      mode: "customScheduled",
      dueAt: "2026-12-02T09:00:00.000Z",
    });

    const listed = await listBufferPosts();
    expect(listed.isMock).toBe(false);
    expect(listed.posts).toHaveLength(1);
    expect(listed.posts[0]?.id).toBe("buf-post-99");
  });

  it("throws BufferApiError instead of falling back to mockQueue when live createPost fails", async () => {
    const { readStore, updateBufferConnection } = await import("./store");
    const { BufferApiError, scheduleBufferPost } = await import("./buffer");

    await updateBufferConnection({
      mode: "token",
      accessToken: "buf_live_secret_token",
      organizationName: "Darwin Workspace",
      connectedAt: new Date().toISOString(),
    });
    const beforeCount = (await readStore()).mockQueue.length;

    globalThis.fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body || "{}")) as { query: string };
      if (body.query.includes("GetOrganizations")) {
        return new Response(
          JSON.stringify({
            data: { account: { organizations: [{ id: "org-1", name: "Org" }] } },
          }),
          { status: 200 }
        );
      }
      if (body.query.includes("GetChannels")) {
        return new Response(
          JSON.stringify({
            data: {
              channels: [
                {
                  id: "ch-ig-1",
                  name: "darwin",
                  displayName: "@darwin",
                  service: "instagram",
                  timezone: "Asia/Hong_Kong",
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          data: {
            createPost: {
              message: "Instagram posts require at least one image or video asset.",
            },
          },
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    await expect(
      scheduleBufferPost({
        format: "ig_carousel",
        channelId: "ch-ig-1",
        text: "Text only IG post",
        mode: "addToQueue",
      })
    ).rejects.toThrowError(BufferApiError);

    const afterCount = (await readStore()).mockQueue.length;
    expect(afterCount).toBe(beforeCount);
  });

  it("rejects customScheduled without a valid scheduledAt date", async () => {
    const { BufferApiError, scheduleBufferPost } = await import("./buffer");

    await expect(
      scheduleBufferPost({
        format: "li_carousel",
        channelId: "mock-li-1",
        text: "Missing date",
        mode: "customScheduled",
        scheduledAt: "",
      })
    ).rejects.toThrowError(BufferApiError);
  });
});
