import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { listPatterns, applyPattern, patternContentWarnings } from "./carousel-pattern-registry";
import { fixtureCarousel, fixtureAssets } from "./carousel-fixture-decks";
import { BUILT_IN_VISUAL_TEMPLATES } from "./presets";
import { SlideCanvas } from "@/components/studio/carousel-preview";
import type { CarouselSlide } from "./types";
import { mediaWarnings, resolveSlideMedia } from "./carousel-slide-media";
import { HighlightedText } from "@/components/studio/carousel-patterns/primitives";

describe("production patterns and media", () => {
  it("highlights editorial phrases while escaping source markup",()=>{
    const html=renderToStaticMarkup(<HighlightedText text="One **clear idea** and <script>" accent="#bd4a28"/>);
    expect(html).toContain("<mark");expect(html).toContain("clear idea");expect(html).toContain("&lt;script&gt;");expect(html).not.toContain("<script>");
  });
  it("renders all eleven manifest patterns and never lists deferred variants", () => {
    expect(listPatterns()).toHaveLength(11);
    for (const slide of fixtureCarousel("en").slides) {
      expect(patternContentWarnings(slide)).toEqual([]);
      expect(mediaWarnings(slide,fixtureAssets)).toEqual([]);
      const html = renderToStaticMarkup(<SlideCanvas slide={slide} totalSlides={11} template={BUILT_IN_VISUAL_TEMPLATES[0]} primaryColor="#BD4A28" secondaryColor="#8B6B4F" brandHandle="@fixture" platform="instagram" aspectRatio="4:5" assets={fixtureAssets} fullResolution/>);
      expect(html).toContain('data-layout="pattern"');
      expect(html.replace(/<[^>]+>/g, "")).toContain(slide.headline.replace(/\*\*/g, ""));
    }
    expect(listPatterns({ role: "cta" }).map(p => p.id)).toEqual(["signal-cta"]);

    const annotatedSlide: CarouselSlide = {
      id: "annotated-1",
      slideNumber: 2,
      role: "body",
      eyebrow: "常見誤區",
      headline: "指令太籠統，最易寫出 **萬用空話**",
      body: "無指定對象同反例，模型只會補上套話。",
      visualDirection: "",
      templateId: "signal-annotated-example",
      patternContent: {
        exampleTitle: "無邊界指令",
        exampleBody: "幫我寫一篇 AI 自動化貼文。",
        exampleNote: "→ 結果：每頁標題相似",
        stampLabel: "AVOID",
        items: [{ title: "鎖定受眾痛點", body: "寫明讀者場景。" }],
        badge: "重點 | 可直接套用",
      },
    };
    const annotatedHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={annotatedSlide}
        totalSlides={3}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#E25319"
        secondaryColor="#121316"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(annotatedHtml).toContain('data-annotated-example="bubble"');
    expect(annotatedHtml).toContain("AVOID");
    expect(annotatedHtml).toContain("鎖定受眾痛點");

    const takeawayHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "takeaway-1",
          slideNumber: 3,
          role: "body",
          headline: "Slow down for **two key rules**",
          body: "",
          visualDirection: "",
          templateId: "signal-editorial-takeaways",
          patternContent: {
            items: [
              { title: "Rule one", body: "Keep copy scannable." },
              { title: "Rule two", body: "Focus on one outcome." },
            ],
            badge: "Pill one | Pill two",
            badgeColor: "#fde047",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(takeawayHtml).toContain('data-ruled-row="takeaway"');
    expect(takeawayHtml).toContain("Rule one");
    expect(takeawayHtml).toContain("color:#fde047");

    const keywordCtaHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "cta-kw",
          slideNumber: 4,
          role: "cta",
          eyebrow: "Comment below",
          headline: "Full Playbook & Templates",
          body: "",
          visualDirection: "",
          templateId: "signal-cta",
          patternContent: {
            keyword: "TEMPLATE",
            action: "Instant playbook & layout specs",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(keywordCtaHtml).toContain('data-cta-mode="keyword"');
    expect(keywordCtaHtml).toContain("TEMPLATE");

    const centeredNoKeywordHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "cta-center",
          slideNumber: 4,
          role: "cta",
          headline: "Save for your next build",
          body: "",
          visualDirection: "",
          templateId: "signal-cta",
          patternContent: {
            align: "center",
            action: "Follow for weekly playbooks",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(centeredNoKeywordHtml).toContain("text-align:center");
    expect(centeredNoKeywordHtml).toContain("Follow for weekly playbooks");

    const bottomDarkEyebrowHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "cta-bottom-eyebrow",
          slideNumber: 4,
          role: "cta",
          eyebrow: "下方留言關鍵字",
          headline: "完整版型庫",
          body: "",
          visualDirection: "",
          templateId: "signal-cta",
          patternContent: {
            align: "left",
            action: "私信發俾你",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={{
          version: 1,
          skinId: "midnight-signal",
          heading: { fontId: "epilogue", weight: 700, sizeScale: 1 },
          body: { fontId: "epilogue", weight: 500, sizeScale: 1 },
        }}
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(bottomDarkEyebrowHtml).toContain("下方留言關鍵字");
    expect(bottomDarkEyebrowHtml).toContain("justify-content:flex-end");

    const multiPillAutoHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "multi-pill-auto",
          slideNumber: 1,
          role: "cover",
          headline: "Cover Headline",
          body: "",
          visualDirection: "",
          templateId: "signal-statement",
          patternContent: {
            badge: "Alpha | Beta | Gamma",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={{
          version: 1,
          skinId: "midnight-signal",
          heading: { fontId: "epilogue", weight: 700, sizeScale: 1 },
          body: { fontId: "epilogue", weight: 500, sizeScale: 1 },
        }}
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(multiPillAutoHtml).toContain("color:#c96b54");
    expect(multiPillAutoHtml).toContain("color:#5eead4");
    expect(multiPillAutoHtml).toContain("color:#fcd34d");

    const midTaupeHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          id: "mid-taupe-pills",
          slideNumber: 2,
          role: "body",
          headline: "Body Headline",
          body: "",
          visualDirection: "",
          templateId: "signal-numbered-list",
          patternContent: {
            items: [
              { title: "One", body: "Copy" },
              { title: "Two", body: "Copy" },
              { title: "Three", body: "Copy" },
            ],
            badge: "TEST1 | TEST2 | TEST3",
          },
        }}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#8B6B4F"
        secondaryColor="#554E3E"
        useSecondaryAsBackground
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={{
          version: 1,
          skinId: "midnight-signal",
          heading: { fontId: "epilogue", weight: 700, sizeScale: 1 },
          body: { fontId: "epilogue", weight: 500, sizeScale: 1 },
        }}
        assets={fixtureAssets}
        fullResolution
      />
    );
    expect(midTaupeHtml).not.toContain("color:#8b6b4f");
    expect(midTaupeHtml).toContain("color:#5eead4");
    expect(midTaupeHtml).toContain("color:#fcd34d");
  });
  it("clamps crop settings and reports missing required images without creating optional frames", () => {
    const deck = fixtureCarousel("en"); const cover = deck.slides[0];
    const media = cover.media![0];
    const crop = resolveSlideMedia({ ...cover, media: [{ ...media, focalPoint: { x: 8, y: -4 }, zoom: 12 }] },fixtureAssets);
    expect(crop[0].focalPoint).toEqual({ x: 1,y: 0 }); expect(crop[0].zoom).toBe(3);
    expect(mediaWarnings({ ...cover, media: [] },fixtureAssets)).toHaveLength(1);
    const comparison = deck.slides.find(s => s.templateId === "spec-ab-comparison")!;
    expect(mediaWarnings({ ...comparison, media: [] },fixtureAssets)).toEqual([]);
    expect(resolveSlideMedia({ ...comparison, media: [] },fixtureAssets).every(m => !m.asset)).toBe(true);
    expect(resolveSlideMedia(deck.slides.find(s => s.templateId === "signal-statement")!,fixtureAssets)).toEqual([]);
  });
  it("preserves source content when applying a pattern and warns rather than inventing evidence", () => {
    const source = fixtureCarousel("en").slides[1];
    const result = applyPattern({ ...source, patternContent: undefined }, "signal-metric-evidence");
    expect(result.headline).toBe(source.headline);
    expect(result.patternContent?.metric).toBeUndefined();
    expect(patternContentWarnings(result).length).toBeGreaterThan(0);
  });
});
