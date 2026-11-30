import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  extractInstagramEmbedCaption,
  extractPostText,
  extractThreadsPosts,
  extractYouTubeCaptionTracks,
  instagramEmbedUrls,
  isInstagramBoilerplate,
  isThreadsBioOrBoilerplate,
  linkedInEmbedUrls,
  parseYouTubeCaptions,
  readMeta,
  unwrapInstagramOgDescription,
  youtubeVideoId,
} from "@/lib/extract-post-text";
import { rejectNonJson } from "@/lib/json-body";
import { fetchPublic, resolvePublicAddress } from "@/lib/public-fetch";
import {
  preferFullOriginal,
  readSyndicationTweet,
  syndicationToken,
  twitterStatusId,
} from "@/lib/tweet";
import { requireViewer } from "@/lib/viewer";

const requestSchema = z.object({
  url: z.string().url("Enter a valid http or https link."),
});

const MAX_BYTES = 1024 * 1024;
const MAX_YT_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

function isLinkedIn(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes("linkedin.") || host === "lnkd.in";
  } catch {
    return false;
  }
}

function isInstagram(url: string): boolean {
  try {
    return new URL(url).hostname.toLowerCase().includes("instagram.");
  } catch {
    return false;
  }
}

function isThreads(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes("threads.net") || host.includes("threads.com");
  } catch {
    return false;
  }
}

async function loadPage(
  startUrl: string,
  browser: boolean,
  maxBytes = MAX_BYTES
): Promise<
  | { html: string; finalUrl: string }
  | { error: NextResponse }
> {
  let current = startUrl;
  let status = 0;
  let headers: Record<string, string | string[] | undefined> = {};
  let html = "";
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const target = await resolvePublicAddress(current);
    if (!target) {
      return {
        error: NextResponse.json(
          { error: "That link cannot be fetched. Paste the post text instead." },
          { status: 400 }
        ),
      };
    }
    const page = await fetchPublic(
      target,
      maxBytes,
      browser ? BROWSER_UA : undefined
    );
    status = page.status;
    headers = page.headers;
    html = page.body.toString("utf-8");
    if (status >= 300 && status < 400) {
      const location = headers.location;
      const next = Array.isArray(location) ? location[0] : location;
      if (!next) break;
      current = new URL(next, current).toString();
      continue;
    }
    break;
  }

  if (status < 200 || status >= 300) {
    return {
      error: NextResponse.json(
        {
          error:
            "The link did not return a readable page. Many social apps block fetching, so paste the caption into the box.",
        },
        { status: 422 }
      ),
    };
  }

  const contentType = String(headers["content-type"] || "");
  if (
    contentType &&
    !contentType.includes("text") &&
    !contentType.includes("json") &&
    !contentType.includes("xml")
  ) {
    return {
      error: NextResponse.json(
        { error: "That link is not a text post. Paste the caption instead." },
        { status: 422 }
      ),
    };
  }

  return { html, finalUrl: current };
}

function guessPlatform(url: string): string | undefined {
  const host = new URL(url).hostname.toLowerCase();
  if (host.includes("linkedin.")) return "LinkedIn";
  if (host.includes("instagram.")) return "Instagram";
  if (host.includes("threads.")) return "Threads";
  if (host === "x.com" || host.includes("twitter.")) return "X / Twitter";
  if (host.includes("tiktok.")) return "TikTok";
  if (host.includes("youtube.") || host === "youtu.be") return "YouTube";
  return undefined;
}

async function fetchYouTubeTranscript(url: string): Promise<NextResponse> {
  const videoId = youtubeVideoId(url);
  if (!videoId) {
    return NextResponse.json(
      { error: "That YouTube link does not include a video ID. Paste the transcript instead." },
      { status: 422 }
    );
  }
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const loaded = await loadPage(watchUrl, true, MAX_YT_BYTES);
  if ("error" in loaded) return loaded.error;

  const title =
    readMeta(loaded.html, "og:title") ||
    readMeta(loaded.html, "twitter:title");
  const tracks = extractYouTubeCaptionTracks(loaded.html);
  for (const track of tracks.slice(0, 2)) {
    for (const candidateUrl of [`${track.baseUrl}&fmt=json3`, track.baseUrl]) {
      const cap = await loadPage(candidateUrl, true, MAX_BYTES);
      if ("error" in cap) continue;
      const transcript = parseYouTubeCaptions(cap.html);
      if (transcript.length >= 10) {
        return NextResponse.json({
          text: transcript.slice(0, 20000),
          language: track.languageCode,
          title: title || undefined,
          platform: "YouTube",
          finalUrl: loaded.finalUrl,
        });
      }
    }
  }

  return NextResponse.json(
    {
      error:
        "No readable YouTube transcript was available for this link (YouTube may require browser verification or captions are disabled). Copy the transcript and paste it with Video Transcript selected.",
    },
    { status: 422 }
  );
}

export async function POST(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const rejected = rejectNonJson(req);
  if (rejected) return rejected;
  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid link" },
        { status: 400 }
      );
    }

    if (youtubeVideoId(parsed.data.url)) {
      return await fetchYouTubeTranscript(parsed.data.url);
    }

    const statusId = twitterStatusId(parsed.data.url);
    let tweetText = "";
    let tweetLang: string | undefined;
    if (statusId) {
      const syndicated = await loadPage(
        `https://cdn.syndication.twimg.com/tweet-result?id=${statusId}&token=${syndicationToken(statusId)}`,
        true
      );
      if (!("error" in syndicated)) {
        const tweet = readSyndicationTweet(syndicated.html);
        tweetText = tweet?.text || "";
        tweetLang = tweet?.lang;
      }
    }

    const loaded = await loadPage(parsed.data.url, isLinkedIn(parsed.data.url));
    if ("error" in loaded && !tweetText) return loaded.error;

    const finalUrl = "error" in loaded ? parsed.data.url : loaded.finalUrl;
    const pages = "error" in loaded ? [] : [loaded];
    if (!("error" in loaded) && isLinkedIn(loaded.finalUrl)) {
      for (const embedUrl of linkedInEmbedUrls(loaded.finalUrl)) {
        const embed = await loadPage(embedUrl, true);
        if (!("error" in embed)) pages.push(embed);
      }
    }
    if (!("error" in loaded) && isInstagram(loaded.finalUrl)) {
      for (const embedUrl of instagramEmbedUrls(loaded.finalUrl)) {
        const embed = await loadPage(embedUrl, false);
        if (!("error" in embed)) pages.push(embed);
      }
    }

    let text = "";
    let title: string | undefined;
    const igLink = isInstagram(finalUrl);
    const threadsLink = isThreads(finalUrl);

    for (const page of pages) {
      if (threadsLink) {
        const threadsPosts = extractThreadsPosts(page.html);
        if (threadsPosts.length > 0 && threadsPosts[0].length > text.length) {
          text = threadsPosts[0];
        }
      }
      if (igLink) {
        const embedCaption = extractInstagramEmbedCaption(page.html);
        if (
          embedCaption &&
          !isInstagramBoilerplate(embedCaption) &&
          embedCaption.length > text.length
        ) {
          text = embedCaption;
        }
      }

      const extracted = extractPostText(page.html);
      if (!title && extracted.title) title = extracted.title;
      let candidate = extracted.text;
      if (igLink) {
        candidate = unwrapInstagramOgDescription(candidate);
        if (isInstagramBoilerplate(candidate)) candidate = "";
      }
      if (threadsLink && isThreadsBioOrBoilerplate(candidate)) {
        candidate = "";
      }
      if (candidate.length > text.length) text = candidate;
    }

    if (tweetText) text = preferFullOriginal(tweetText, text);
    text = text.slice(0, 20000);

    if (text.length < 10) {
      const error = igLink
        ? "Instagram hid or restricted this post behind a login wall. Paste the caption into the box."
        : threadsLink
          ? "No thread post could be extracted from that Threads link. Paste the thread text into the box."
          : "No post text was found on that page. Paste the caption into the box.";
      return NextResponse.json({ error }, { status: 422 });
    }

    return NextResponse.json({
      text,
      language: tweetLang,
      title: title || undefined,
      platform: guessPlatform(finalUrl),
      finalUrl,
    });
  } catch (err) {
    console.error("Source fetch error:", err);
    return NextResponse.json(
      { error: "Could not load that link. Paste the post text instead." },
      { status: 500 }
    );
  }
}
