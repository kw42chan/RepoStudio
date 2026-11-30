export function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : "";
    })
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : "";
    });
}

function readAttr(tag: string, name: string): string | undefined {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i")
  );
  if (!match) return undefined;
  return match[2] ?? match[3] ?? "";
}

export function readMeta(html: string, key: string): string | undefined {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const prop = (readAttr(tag, "property") || readAttr(tag, "name") || "")
      .toLowerCase();
    if (prop !== key.toLowerCase()) continue;
    const content = readAttr(tag, "content");
    if (content) return decodeEntities(content).trim();
  }
  return undefined;
}

function htmlToText(inner: string): string {
  const text = decodeEntities(
    inner
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  );
  return text
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function readMarkedBlock(html: string, marker: string): string | undefined {
  const at = html.indexOf(marker);
  if (at < 0) return undefined;
  const open = html.lastIndexOf("<", at);
  const start = html.indexOf(">", at);
  if (open < 0 || start < 0) return undefined;
  const tagName = /^<\s*([a-z0-9]+)/i.exec(html.slice(open, start))?.[1];
  if (!tagName) return undefined;
  const close = html.toLowerCase().indexOf(`</${tagName.toLowerCase()}>`, start);
  if (close < 0) return undefined;
  const text = htmlToText(html.slice(start + 1, close));
  return text.length > 0 ? text : undefined;
}

function readJsonLdArticle(html: string): string | undefined {
  const blocks = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  let best = "";
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1]) as unknown;
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (!node || typeof node !== "object") continue;
        const body = (node as { articleBody?: unknown }).articleBody;
        if (typeof body === "string" && body.trim().length > best.length) {
          best = body.trim();
        }
      }
    } catch {
      continue;
    }
  }
  return best || undefined;
}

export function extractPostText(html: string): {
  text: string;
  title?: string;
} {
  const title =
    readMeta(html, "og:title") ||
    readMeta(html, "twitter:title") ||
    decodeEntities(html.match(/<title>([^<]+)<\/title>/i)?.[1] || "").trim() ||
    undefined;
  const description =
    readMeta(html, "og:description") ||
    readMeta(html, "twitter:description") ||
    readMeta(html, "description");
  const article = readJsonLdArticle(html);
  const commentary =
    readMarkedBlock(html, "main-feed-activity-embed-card__commentary") ||
    readMarkedBlock(html, "main-feed-activity-card__commentary");

  const post = longestSamePost(
    [article, commentary, description].filter((item): item is string =>
      Boolean(item && item.trim())
    )
  );

  if (post) return { text: post, title };
  if (description) return { text: description, title };
  return { text: "", title };
}

function longestSamePost(parts: string[]): string {
  let best = "";
  for (const part of parts) {
    const next = part.trim();
    if (!next) continue;
    if (!best) {
      best = next;
      continue;
    }
    const a = best.replace(/\s+/g, " ").trim();
    const b = next.replace(/\s+/g, " ").trim();
    const samePost =
      a.slice(0, 48) === b.slice(0, 48) ||
      a.startsWith(b.slice(0, 48)) ||
      b.startsWith(a.slice(0, 48));
    if (samePost && b.length > a.length) best = next;
    if (!samePost && best.length < 180 && next.length > best.length + 200) {
      best = next;
    }
  }
  return best;
}

export function linkedInEmbedUrls(pageUrl: string): string[] {
  let decoded = pageUrl;
  try {
    decoded = decodeURIComponent(pageUrl);
  } catch {
    decoded = pageUrl;
  }
  const ids = new Set<string>();
  const activity = decoded.match(/activity[:-](\d{8,})/i)?.[1];
  const share = decoded.match(/urn:li:share:(\d{8,})/i)?.[1];
  const ugc = decoded.match(/urn:li:ugcPost:(\d{8,})/i)?.[1];
  if (activity) ids.add(`urn:li:activity:${activity}`);
  if (share) ids.add(`urn:li:share:${share}`);
  if (ugc) ids.add(`urn:li:ugcPost:${ugc}`);
  return [...ids].map(
    (urn) => `https://www.linkedin.com/embed/feed/update/${urn}`
  );
}

export function instagramEmbedUrls(pageUrl: string): string[] {
  try {
    const parsed = new URL(pageUrl);
    if (!parsed.hostname.toLowerCase().includes("instagram.")) return [];
    const match = parsed.pathname.match(/^\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/i);
    if (!match) return [];
    return [`https://www.instagram.com/p/${match[1]}/embed/captioned/`];
  } catch {
    return [];
  }
}

export function extractInstagramEmbedCaption(html: string): string | undefined {
  const block = readMarkedBlock(html, 'class="Caption"');
  if (!block) return undefined;
  const userMatch = html.match(
    /<a[^>]*class="CaptionUsername"[^>]*>([^<]+)<\/a>/i
  );
  let cleaned = block;
  if (userMatch?.[1]) {
    const handle = decodeEntities(userMatch[1]).trim();
    if (cleaned.startsWith(handle)) {
      cleaned = cleaned.slice(handle.length).trim();
    }
  }
  cleaned = cleaned
    .replace(/\n*(?:View all \d+ comments|Add a comment\.{3}|See more on Instagram)\s*$/i, "")
    .trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

export function unwrapInstagramOgDescription(text: string): string {
  const match = text.match(
    /^[\d,.kKmMbB\s]+likes?,\s*[\d,.kKmMbB\s]+comments?\s*-\s*[^:]+:\s*"([\s\S]+)"\.?\s*$/
  );
  if (match?.[1]) return match[1].trim();
  const quoted = text.match(/^[^:]{4,100}on [^:]{4,40}:\s*"([\s\S]+)"\.?\s*$/);
  if (quoted?.[1]) return quoted[1].trim();
  return text;
}

export function isInstagramBoilerplate(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return true;
  return (
    /^(?:log in|sign up|create an account)\b/i.test(normalized) ||
    /see photos,?\s*videos and more/i.test(normalized) ||
    /^welcome back to instagram/i.test(normalized)
  );
}

function collectThreadsTexts(node: unknown, out: string[], seen: Set<string>) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectThreadsTexts(item, out, seen);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj.thread_items)) {
    const parts: string[] = [];
    for (const entry of obj.thread_items) {
      if (!entry || typeof entry !== "object") continue;
      const post = (entry as { post?: unknown }).post;
      if (!post || typeof post !== "object") continue;
      const captionText = (post as { caption?: { text?: unknown } }).caption?.text;
      let text = typeof captionText === "string" ? captionText.trim() : "";
      if (!text) {
        const fragments = (
          post as {
            text_post_app_info?: {
              text_fragments?: { fragments?: Array<{ plaintext?: unknown }> };
            };
          }
        ).text_post_app_info?.text_fragments?.fragments;
        if (Array.isArray(fragments)) {
          text = fragments
            .map((f) => (typeof f?.plaintext === "string" ? f.plaintext : ""))
            .join("")
            .trim();
        }
      }
      if (text) parts.push(text);
    }
    const combined = parts.join("\n\n").trim();
    if (combined && !seen.has(combined)) {
      seen.add(combined);
      out.push(combined);
    }
  }
  for (const value of Object.values(obj)) {
    collectThreadsTexts(value, out, seen);
  }
}

export function extractThreadsPosts(html: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const scripts = html.matchAll(
    /<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const script of scripts) {
    const body = script[1];
    if (!body.includes("thread_items")) continue;
    try {
      collectThreadsTexts(JSON.parse(body), out, seen);
    } catch {
      continue;
    }
  }
  return out;
}

export function isThreadsBioOrBoilerplate(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return true;
  return (
    /\b\d+(?:\.\d+)?[kmb]?\s+followers\b/i.test(normalized) ||
    /\bsee the latest conversations with\b/i.test(normalized) ||
    /\blog in or sign up\b/i.test(normalized) ||
    /^(?:threads|log in|sign up)\s*$/i.test(normalized)
  );
}

export function youtubeVideoId(rawUrl: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.replace(/^\/+/, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined;
    }
    if (!host.includes("youtube.")) return undefined;
    const v = url.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const match = url.pathname.match(
      /^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})/
    );
    return match?.[1];
  } catch {
    return undefined;
  }
}

export interface YouTubeCaptionTrack {
  baseUrl: string;
  languageCode?: string;
  kind?: string;
}

export function extractYouTubeCaptionTracks(
  html: string
): YouTubeCaptionTrack[] {
  const match = html.match(/"captionTracks"\s*:\s*(\[[\s\S]*?\])\s*[,}]/);
  if (!match) return [];
  try {
    const raw = JSON.parse(match[1]) as Array<{
      baseUrl?: unknown;
      languageCode?: unknown;
      kind?: unknown;
    }>;
    const tracks = raw
      .filter((t) => typeof t?.baseUrl === "string" && t.baseUrl.startsWith("http"))
      .map((t) => ({
        baseUrl: String(t.baseUrl),
        languageCode:
          typeof t.languageCode === "string" ? t.languageCode : undefined,
        kind: typeof t.kind === "string" ? t.kind : undefined,
      }));
    return tracks.sort((a, b) => {
      const aAsr = a.kind === "asr" ? 1 : 0;
      const bAsr = b.kind === "asr" ? 1 : 0;
      if (aAsr !== bAsr) return aAsr - bAsr;
      const aEn = a.languageCode?.startsWith("en") ? 0 : 1;
      const bEn = b.languageCode?.startsWith("en") ? 0 : 1;
      return aEn - bEn;
    });
  } catch {
    return [];
  }
}

export function parseYouTubeCaptions(payload: string): string {
  const trimmed = payload.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{")) {
    try {
      const json = JSON.parse(trimmed) as {
        events?: Array<{ segs?: Array<{ utf8?: unknown }> }>;
      };
      const lines = (json.events ?? [])
        .map((ev) =>
          (ev.segs ?? [])
            .map((seg) => (typeof seg?.utf8 === "string" ? seg.utf8 : ""))
            .join("")
            .replace(/\s+/g, " ")
            .trim()
        )
        .filter((line) => line && line !== "\n");
      return lines.join(" ").replace(/\s+/g, " ").trim();
    } catch {
      return "";
    }
  }
  const chunks: string[] = [];
  for (const match of trimmed.matchAll(/<(?:text|p)\b[^>]*>([\s\S]*?)<\/(?:text|p)>/gi)) {
    const clean = decodeEntities(match[1].replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
    if (clean) chunks.push(clean);
  }
  return chunks.join(" ").replace(/\s+/g, " ").trim();
}
