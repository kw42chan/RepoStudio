import { describe, expect, it } from "vitest";
import {
  extractInstagramEmbedCaption,
  extractThreadsPosts,
  extractYouTubeCaptionTracks,
  instagramEmbedUrls,
  isInstagramBoilerplate,
  isThreadsBioOrBoilerplate,
  parseYouTubeCaptions,
  unwrapInstagramOgDescription,
  youtubeVideoId,
} from "./extract-post-text";

describe("Instagram extractors", () => {
  it("builds embed captioned URLs for posts and reels", () => {
    expect(instagramEmbedUrls("https://www.instagram.com/p/Dc8YjGygHb2/")).toEqual([
      "https://www.instagram.com/p/Dc8YjGygHb2/embed/captioned/",
    ]);
    expect(instagramEmbedUrls("https://www.instagram.com/reel/AbC123_xy/")).toEqual([
      "https://www.instagram.com/p/AbC123_xy/embed/captioned/",
    ]);
    expect(instagramEmbedUrls("https://example.com/p/123")).toEqual([]);
  });

  it("extracts full caption from Instagram embed HTML without username prefix or footer", () => {
    const html = `
      <div class="Caption">
        <a class="CaptionUsername" href="https://www.instagram.com/edwardai.tech/">edwardai.tech</a><br /><br />
        Line one of caption.<br />Line two with &amp; entity.
        <div class="CaptionComments">View all 12 comments</div>
      </div>
    `;
    expect(extractInstagramEmbedCaption(html)).toBe(
      "Line one of caption.\nLine two with & entity."
    );
  });

  it("unwraps Instagram og:description wrapper and detects login walls", () => {
    expect(
      unwrapInstagramOgDescription(
        '53 likes, 23 comments - edwardai.tech on September 6, 2026: "First line\nSecond line".'
      )
    ).toBe("First line\nSecond line");
    expect(isInstagramBoilerplate("Log in • Instagram")).toBe(true);
    expect(isInstagramBoilerplate("Actual creator caption text.")).toBe(false);
  });
});

describe("Threads extractors", () => {
  it("extracts thread_items captions from Threads SSR JSON and ignores follower bio boilerplate", () => {
    const html = `
      <html>
        <head><meta property="og:description" content="1.1M Followers • 454 Threads • Head of Instagram." /></head>
        <body>
          <script type="application/json">{"require":[["ScheduledServerJS","handle",null,[{"thread_items":[{"post":{"caption":{"text":"First thread post about product velocity."}}},{"post":{"text_post_app_info":{"text_fragments":{"fragments":[{"plaintext":"Second part "},{"plaintext":"of the thread."}]}}}}]}]]]}</script>
        </body>
      </html>
    `;
    expect(extractThreadsPosts(html)).toEqual([
      "First thread post about product velocity.\n\nSecond part of the thread.",
    ]);
    expect(isThreadsBioOrBoilerplate("1.1M Followers • 454 Threads")).toBe(true);
    expect(
      isThreadsBioOrBoilerplate("See the latest conversations with @mosseri.")
    ).toBe(true);
    expect(
      isThreadsBioOrBoilerplate("First thread post about product velocity.")
    ).toBe(false);
  });
});

describe("YouTube extractors", () => {
  it("parses video IDs across watch, shortlink, shorts, live, and embed URLs", () => {
    expect(youtubeVideoId("https://www.youtube.com/watch?v=jNQXAC9IVRw")).toBe(
      "jNQXAC9IVRw"
    );
    expect(youtubeVideoId("https://youtu.be/jNQXAC9IVRw?t=5")).toBe(
      "jNQXAC9IVRw"
    );
    expect(youtubeVideoId("https://www.youtube.com/shorts/jNQXAC9IVRw")).toBe(
      "jNQXAC9IVRw"
    );
    expect(youtubeVideoId("https://www.youtube.com/live/jNQXAC9IVRw")).toBe(
      "jNQXAC9IVRw"
    );
    expect(youtubeVideoId("https://example.com/watch?v=jNQXAC9IVRw")).toBeUndefined();
  });

  it("prioritizes manual English caption tracks and parses JSON3 and XML payloads", () => {
    const html = `"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?lang=es","languageCode":"es","kind":"asr"},{"baseUrl":"https://www.youtube.com/api/timedtext?lang=en","languageCode":"en"}],`;
    const tracks = extractYouTubeCaptionTracks(html);
    expect(tracks[0]?.languageCode).toBe("en");

    expect(
      parseYouTubeCaptions(
        JSON.stringify({
          events: [
            { segs: [{ utf8: "All right," }, { utf8: " so here we are" }] },
            { segs: [{ utf8: "in front of the elephants." }] },
          ],
        })
      )
    ).toBe("All right, so here we are in front of the elephants.");

    expect(
      parseYouTubeCaptions(
        '<transcript><text start="0" dur="2">Hello &amp; welcome</text><text start="2" dur="2">to the show.</text></transcript>'
      )
    ).toBe("Hello & welcome to the show.");
  });
});
