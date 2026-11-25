import { resolveBufferOAuthSettings } from "./buffer-settings";
import {
  addMockQueuePost,
  readStore,
  upsertDraft,
} from "./store";
import {
  BufferChannel,
  BufferScheduleMode,
  ContentFormat,
  ScheduledPost,
} from "./types";

export const BUFFER_GRAPHQL_ENDPOINT = "https://api.buffer.com";

export class BufferApiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "BufferApiError";
    this.status = status;
  }
}

interface GraphqlOrganization {
  id: string;
  name?: string | null;
}

interface GraphqlChannel {
  id: string;
  name?: string | null;
  displayName?: string | null;
  service: string;
  avatar?: string | null;
  timezone?: string | null;
}

interface GraphqlPostNode {
  id: string;
  text?: string | null;
  dueAt?: string | null;
  createdAt?: string | null;
  channelId?: string | null;
  status?: string | null;
}

interface BufferGraphqlResponse<T> {
  data?: T;
  errors?: Array<{ message?: string }>;
}

const MOCK_CHANNELS: BufferChannel[] = [
  {
    id: "mock-ig-1",
    service: "instagram",
    formattedUsername: "@yourbrand.ig",
    timezone: "Asia/Hong_Kong",
    isMock: true,
  },
  {
    id: "mock-li-1",
    service: "linkedin",
    formattedUsername: "Your Brand (LinkedIn)",
    timezone: "Asia/Hong_Kong",
    isMock: true,
  },
];

function bufferEndpoint(): string {
  return process.env.BUFFER_API_URL?.trim() || BUFFER_GRAPHQL_ENDPOINT;
}

function isPublicHttpUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      host !== "::1" &&
      !host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export function normalizeScheduledAtIso(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) {
    throw new BufferApiError(
      "Choose a date and time before scheduling a custom post.",
      400
    );
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    throw new BufferApiError("Enter a valid scheduled date and time.", 400);
  }
  return new Date(timestamp).toISOString();
}

async function bufferGraphql<T>(
  token: string,
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(bufferEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(variables ? { query, variables } : { query }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    throw new BufferApiError(
      err instanceof Error && err.name === "TimeoutError"
        ? "Buffer API timed out. Try again in a moment."
        : "Could not reach Buffer API. Check your network connection and try again.",
      502
    );
  }

  let payload: BufferGraphqlResponse<T> | null = null;
  try {
    payload = (await res.json()) as BufferGraphqlResponse<T>;
  } catch {
    payload = null;
  }

  if (res.status === 401 || res.status === 403) {
    throw new BufferApiError(
      payload?.errors?.[0]?.message ||
        "Buffer rejected your access token. Generate a new API key in Buffer Settings > API and reconnect.",
      401
    );
  }

  if (!res.ok) {
    throw new BufferApiError(
      payload?.errors?.[0]?.message ||
        `Buffer API returned HTTP ${res.status}.`,
      res.status >= 400 && res.status < 500 ? res.status : 502
    );
  }

  if (payload?.errors?.length) {
    const message =
      payload.errors
        .map((e) => e.message)
        .filter(Boolean)
        .join("; ") || "Buffer API returned an error.";
    throw new BufferApiError(
      message,
      /unauthor|auth|token|forbid/i.test(message) ? 401 : 502
    );
  }

  if (!payload?.data) {
    throw new BufferApiError("Buffer API returned an empty response.", 502);
  }

  return payload.data;
}

const GET_ORGANIZATIONS_QUERY = `
  query GetOrganizations {
    account {
      organizations {
        id
        name
      }
    }
  }
`;

const GET_CHANNELS_QUERY = `
  query GetChannels($input: ChannelsInput!) {
    channels(input: $input) {
      id
      name
      displayName
      service
      avatar
      timezone
    }
  }
`;

const GET_POSTS_QUERY = `
  query GetPosts($input: PostsInput!) {
    posts(first: 25, input: $input) {
      edges {
        node {
          id
          text
          dueAt
          createdAt
          channelId
          status
        }
      }
    }
  }
`;

const CREATE_POST_MUTATION = `
  mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess {
        post {
          id
          text
          dueAt
          status
        }
      }
      ... on InvalidInputError {
        message
      }
      ... on LimitReachedError {
        message
      }
      ... on UnexpectedError {
        message
      }
      ... on MutationError {
        message
      }
    }
  }
`;

async function fetchOrganizations(token: string): Promise<GraphqlOrganization[]> {
  const data = await bufferGraphql<{
    account?: { organizations?: GraphqlOrganization[] | null } | null;
  }>(token, GET_ORGANIZATIONS_QUERY);
  return data.account?.organizations ?? [];
}

function normalizeService(
  service: string | undefined
): "instagram" | "linkedin" | null {
  const lower = service?.trim().toLowerCase();
  if (lower === "instagram" || lower === "linkedin") {
    return lower;
  }
  return null;
}

async function fetchLiveOrganizationsAndChannels(token: string): Promise<{
  organizations: GraphqlOrganization[];
  channels: Array<BufferChannel & { organizationId: string }>;
}> {
  const organizations = await fetchOrganizations(token);
  const allChannels: Array<BufferChannel & { organizationId: string }> = [];

  await Promise.all(
    organizations.map(async (org) => {
      const data = await bufferGraphql<{
        channels?: GraphqlChannel[] | null;
      }>(token, GET_CHANNELS_QUERY, {
        input: { organizationId: org.id },
      });

      for (const ch of data.channels ?? []) {
        const service = normalizeService(ch.service);
        if (!service) continue;
        allChannels.push({
          id: ch.id,
          service,
          formattedUsername: ch.displayName || ch.name || ch.id,
          avatar: ch.avatar || undefined,
          timezone: ch.timezone || "UTC",
          isMock: false,
          organizationId: org.id,
        });
      }
    })
  );

  return { organizations, channels: allChannels };
}

export async function verifyBufferToken(
  token: string
): Promise<{ organizationName: string }> {
  const organizations = await fetchOrganizations(token);
  const firstName = organizations[0]?.name?.trim();
  return {
    organizationName: firstName || "Buffer Personal Token",
  };
}

export function isBufferOAuthConfigured(): boolean {
  return Boolean(
    process.env.BUFFER_CLIENT_ID && process.env.BUFFER_CLIENT_SECRET
  );
=======
export async function isBufferOAuthConfigured(): Promise<boolean> {
  const oauth = await resolveBufferOAuthSettings();
  return oauth.configured;
>>>>>>> feat/buffer-oauth-and-grid-colors
}

export async function getActiveBufferToken(): Promise<string | undefined> {
  const store = await readStore();
  if (
    (store.bufferConnection.mode === "oauth" ||
      store.bufferConnection.mode === "token") &&
    store.bufferConnection.accessToken
  ) {
    return store.bufferConnection.accessToken;
  }
  if (store.bufferConnection.mode === "disconnected") {
    return process.env.BUFFER_ACCESS_TOKEN || undefined;
  }
  return store.bufferConnection.mode === "demo"
    ? undefined
    : process.env.BUFFER_ACCESS_TOKEN || undefined;
}

export async function listBufferChannels(): Promise<{
  channels: BufferChannel[];
  isMock: boolean;
}> {
  const store = await readStore();
  const token = await getActiveBufferToken();

  if (store.bufferConnection.mode === "disconnected" && !token) {
    return { channels: [], isMock: true };
  }

  if (token && store.bufferConnection.mode !== "demo") {
    const { channels } = await fetchLiveOrganizationsAndChannels(token);
    return {
      channels: channels.map((ch) => ({
        id: ch.id,
        service: ch.service,
        formattedUsername: ch.formattedUsername,
        avatar: ch.avatar,
        timezone: ch.timezone,
        isMock: ch.isMock,
      })),
      isMock: false,
    };
  }

  return { channels: MOCK_CHANNELS, isMock: true };
}

export async function listBufferPosts(): Promise<{
  posts: ScheduledPost[];
  isMock: boolean;
}> {
  const store = await readStore();
  const token = await getActiveBufferToken();

  if (token && store.bufferConnection.mode !== "demo") {
    const { organizations, channels } =
      await fetchLiveOrganizationsAndChannels(token);
    if (channels.length === 0) {
      return { posts: [], isMock: false };
    }

    const channelById = new Map(channels.map((ch) => [ch.id, ch]));
    const allPosts: ScheduledPost[] = [];

    await Promise.all(
      organizations.map(async (org) => {
        const orgChannelIds = channels
          .filter((ch) => ch.organizationId === org.id)
          .map((ch) => ch.id);
        if (orgChannelIds.length === 0) return;

        const data = await bufferGraphql<{
          posts?: { edges?: Array<{ node?: GraphqlPostNode | null }> | null } | null;
        }>(token, GET_POSTS_QUERY, {
          input: {
            organizationId: org.id,
            sort: [
              { field: "dueAt", direction: "desc" },
              { field: "createdAt", direction: "desc" },
            ],
            filter: {
              status: ["scheduled"],
              channelIds: orgChannelIds,
            },
          },
        });

        for (const edge of data.posts?.edges ?? []) {
          const node = edge?.node;
          if (!node?.id) continue;
          const ch = node.channelId ? channelById.get(node.channelId) : undefined;
          const service = ch?.service ?? "linkedin";
          allPosts.push({
            id: node.id,
            format: service === "linkedin" ? "li_carousel" : "ig_carousel",
            channelId: ch?.id ?? node.channelId ?? "",
            channelName: ch?.formattedUsername ?? "Buffer Channel",
            service,
            text: node.text || "",
            mode: node.dueAt ? "customScheduled" : "addToQueue",
            scheduledAt: node.dueAt || undefined,
            status:
              node.status === "sent"
                ? "sent"
                : node.dueAt
                  ? "scheduled"
                  : "queued",
            createdAt:
              node.createdAt || node.dueAt || new Date().toISOString(),
            isMock: false,
          });
        }
      })
    );

    allPosts.sort(
      (a, b) =>
        Date.parse(b.scheduledAt || b.createdAt) -
        Date.parse(a.scheduledAt || a.createdAt)
    );
    return { posts: allPosts, isMock: false };
  }

  return { posts: store.mockQueue, isMock: true };
}

export async function scheduleBufferPost(params: {
  draftId?: string;
  format: ContentFormat;
  channelId: string;
  text: string;
  mediaUrl?: string;
  mediaFileName?: string;
  publicOrigin?: string;
  mode: BufferScheduleMode;
  scheduledAt?: string;
}): Promise<{ post: ScheduledPost; isMock: boolean }> {
  const store = await readStore();
  const token = await getActiveBufferToken();
  const normalizedScheduledAt =
    params.mode === "customScheduled"
      ? normalizeScheduledAtIso(params.scheduledAt)
      : undefined;

  const absoluteMediaUrl =
    params.mediaUrl && params.mediaUrl.startsWith("/") && params.publicOrigin
      ? `${params.publicOrigin}${params.mediaUrl}`
      : params.mediaUrl;

  if (token && store.bufferConnection.mode !== "demo") {
    const { channels } = await listBufferChannels();
    const channel = channels.find((c) => c.id === params.channelId);
    if (!channel || channel.isMock) {
      throw new BufferApiError(
        "Selected Buffer channel was not found in your connected Buffer workspace. Reopen the dialog to refresh channels.",
        400
      );
    }

    const input: Record<string, unknown> = {
      channelId: channel.id,
      text: params.text,
      schedulingType: "automatic",
      mode: params.mode,
    };

    if (params.mode === "customScheduled" && normalizedScheduledAt) {
      input.dueAt = normalizedScheduledAt;
    }

    if (isPublicHttpUrl(absoluteMediaUrl)) {
      input.assets =
        params.format === "reel"
          ? [{ video: { url: absoluteMediaUrl } }]
          : [{ image: { url: absoluteMediaUrl } }];
    }

    const data = await bufferGraphql<{
      createPost?: {
        post?: {
          id: string;
          text?: string | null;
          dueAt?: string | null;
          status?: string | null;
        } | null;
        message?: string | null;
      } | null;
    }>(token, CREATE_POST_MUTATION, { input });

    const created = data.createPost;
    if (!created?.post) {
      throw new BufferApiError(
        created?.message || "Buffer could not schedule this post.",
        400
      );
    }

    const post: ScheduledPost = {
      id: created.post.id,
      draftId: params.draftId,
      format: params.format,
      channelId: channel.id,
      channelName: channel.formattedUsername,
      service: channel.service,
      text: params.text,
      mediaUrl: params.mediaUrl,
      mediaFileName: params.mediaFileName,
      mode: params.mode,
      scheduledAt: created.post.dueAt || normalizedScheduledAt,
      status:
        params.mode === "shareNow"
          ? "sent"
          : params.mode === "customScheduled"
            ? "scheduled"
            : "queued",
      createdAt: new Date().toISOString(),
      isMock: false,
    };

    if (params.draftId) {
      const draft = store.drafts.find((d) => d.id === params.draftId);
      if (draft) {
        await upsertDraft({
          ...draft,
          bufferStatus:
            params.mode === "shareNow"
              ? "published"
              : params.mode === "customScheduled"
                ? "scheduled"
                : "queued",
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return { post, isMock: false };
  }

  const channel =
    MOCK_CHANNELS.find((c) => c.id === params.channelId) || MOCK_CHANNELS[0];

  const mockPost: ScheduledPost = {
    id: `mock-post-${Date.now()}`,
    draftId: params.draftId,
    format: params.format,
    channelId: channel.id,
    channelName: channel.formattedUsername,
    service: channel.service,
    text: params.text,
    mediaUrl: params.mediaUrl,
    mediaFileName: params.mediaFileName,
    mode: params.mode,
    scheduledAt: normalizedScheduledAt,
    status:
      params.mode === "shareNow"
        ? "sent"
        : params.mode === "customScheduled"
          ? "scheduled"
          : "queued",
    createdAt: new Date().toISOString(),
    isMock: true,
  };

  await addMockQueuePost(mockPost);

  if (params.draftId) {
    const draft = store.drafts.find((d) => d.id === params.draftId);
    if (draft) {
      await upsertDraft({
        ...draft,
        bufferStatus:
          params.mode === "shareNow"
            ? "published"
            : params.mode === "customScheduled"
              ? "scheduled"
              : "queued",
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return { post: mockPost, isMock: true };
}
