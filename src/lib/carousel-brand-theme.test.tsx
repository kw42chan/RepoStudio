import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CAROUSEL_FONTS, normalizeBrandDesign, brandDesignSchema, resolveFont } from "./carousel-fonts";
import { resolveBrandTheme } from "./carousel-brand-theme";
import { normalizeStore } from "./store";
import { BUILT_IN_VISUAL_TEMPLATES } from "./presets";
import { SlideCanvas } from "@/components/studio/carousel-preview";
import type { CarouselSlide } from "./types";
import { fixtureCarousel } from "./carousel-fixture-decks";

describe("brand typography", () => {
  it("keeps body settings independent of heading settings and rejects invalid settings", () => {
    const template = BUILT_IN_VISUAL_TEMPLATES[0];
    const design = normalizeBrandDesign(undefined);
    const before = resolveBrandTheme({ design }, template);
    const after = resolveBrandTheme({ design: { ...design, heading: { fontId: "lora", weight: 800, sizeScale: 1.2 } } }, template);
    expect(after.body).toEqual(before.body);
    expect(after.heading.fontFamily).not.toBe(before.heading.fontFamily);
    expect(after.heading.weight).toBe(700);
    expect(brandDesignSchema.safeParse({ ...design, version: 2 }).success).toBe(false);
    expect(brandDesignSchema.safeParse({ ...design, body: { ...design.body, sizeScale: .1 } }).success).toBe(false);
    expect(CAROUSEL_FONTS.filter(f => f.cjk)).toHaveLength(4);
    for (const font of CAROUSEL_FONTS) expect(resolveFont(font.id).css).toMatch(/noto/);
  });

  it("migrates old presets and drafts without changing unrelated data", () => {
    const preset = { id: "old", name: "Old", voice: "Direct", audience: "Builders", cta: "Save", handle: "@old", primaryColor: "#123456", secondaryColor: "#654321", defaultWritingStyle: "educational" as const };
    const legacyCarousel={...fixtureCarousel("en"),visualTemplateId:"newsletter-serif",design:undefined};
    const sourcePost={id:"source",rawText:"Original content",brandVoice:"Direct",targetAudience:"Builders",ctaPreference:"Save",createdAt:"2026-01-01"};
    const idea={id:"idea",angleType:"Educational",title:"Original",hook:"Original hook",summary:"Keep",rationale:"Keep",formatFit:{reel:80,igCarousel:90,liCarousel:90}};
    const draft={id:"old-draft",title:"Original draft",sourcePost,idea,igCarousel:legacyCarousel,createdAt:"2026-01-01",updatedAt:"2026-01-01"};
    const pack={id:"old-pack",name:"Old pack",platform:"instagram" as const,slideTemplateIds:["hook-scroll-cover"],catalogVersion:"1.3.0",createdAt:"2026-01-01"};
    const migrated = normalizeStore({ brandPresets: [preset],drafts:[draft],layoutPacks:[pack] });
    expect(migrated.brandPresets[0].design).toEqual(normalizeBrandDesign(undefined));
    expect(migrated.brandPresets[0]).toMatchObject(preset);
    expect(migrated.drafts[0].igCarousel?.design?.heading.fontId).toBe("lora");
    expect(migrated.drafts[0].sourcePost).toEqual(sourcePost);
    expect(migrated.drafts[0].igCarousel?.slides).toEqual(legacyCarousel.slides);
    expect(migrated.layoutPacks).toEqual([pack]);
    expect(normalizeStore(migrated)).toEqual(migrated);
  });

  it.each(["hook-scroll-cover", "ref-edwardai-body-tip-lock-three"])("uses identical resolved typography in preview and export for %s", templateId => {
    const slide: CarouselSlide = { id: "a", slideNumber: 1, role: "cover", headline: "中文 heading", body: "Supporting copy", visualDirection: "", templateId };
    const design = normalizeBrandDesign(undefined);
    design.heading.fontId = "lora"; design.body.fontId = "inter";
    const props = { slide, totalSlides: 3, template: BUILT_IN_VISUAL_TEMPLATES[0], primaryColor: "#123456", secondaryColor: "#654321", brandHandle: "@test", platform: "instagram" as const, aspectRatio: "4:5" as const, design };
    for (const fullResolution of [false, true]) {
      const html = renderToStaticMarkup(<SlideCanvas {...props} fullResolution={fullResolution}/>);
      expect(html).toContain("--font-lora"); expect(html).toContain("--font-inter");
      expect(html).toContain("font-weight:700"); expect(html).toContain("font-weight:500");
    }
  });

  it("renders editorial-spine chrome on all slides and dimmed photo cover surfaces in preview and export", () => {
    const design = normalizeBrandDesign({
      ...normalizeBrandDesign(undefined),
      skinId: "editorial-spine",
    });
    const assets = [
      {
        id: "cover-photo-1",
        fileName: "cover.jpg",
        mimeType: "image/jpeg" as const,
        sizeBytes: 12000,
        width: 1080,
        height: 1350,
        url: "/api/image-assets/cover-photo-1",
        createdAt: "2026-11-28T00:00:00.000Z",
      },
    ];
    const coverSlide: CarouselSlide = {
      id: "s1",
      slideNumber: 1,
      role: "cover",
      eyebrow: "CIC APP · DATA BREACH",
      headline: "密碼可以改，\n**身份證號碼改唔到**",
      body: "建造業議會 App 出事",
      visualDirection: "",
      templateId: "signal-statement",
      surface: {
        kind: "photo",
        assetId: "cover-photo-1",
        dim: 0.6,
        dimStyle: "bottom-gradient",
      },
    };
    const bodySlide: CarouselSlide = {
      id: "s2",
      slideNumber: 2,
      role: "body",
      headline: "Key steps",
      body: "",
      visualDirection: "",
      templateId: "signal-numbered-list",
      patternContent: { items: [{ title: "Step 1", body: "Check account" }] },
    };
    for (const fullResolution of [false, true]) {
      const coverHtml = renderToStaticMarkup(
        <SlideCanvas
          slide={coverSlide}
          totalSlides={2}
          template={BUILT_IN_VISUAL_TEMPLATES[0]}
          primaryColor="#E25319"
          secondaryColor="#121316"
          brandHandle="@mini_littlechanges"
          platform="instagram"
          aspectRatio="4:5"
          design={design}
          assets={assets}
          fullResolution={fullResolution}
        />
      );
      expect(coverHtml).toContain('data-carousel-skin="editorial-spine"');
      expect(coverHtml).toContain('data-editorial-spine="right"');
      expect(coverHtml).toContain('data-editorial-spine="tab"');
      expect(coverHtml).toContain('data-surface-photo="cover-photo-1"');
      expect(coverHtml).toContain('data-surface-scrim="bottom-gradient"');
      expect(coverHtml).toContain("background:#e25319");

      const bodyHtml = renderToStaticMarkup(
        <SlideCanvas
          slide={bodySlide}
          totalSlides={2}
          template={BUILT_IN_VISUAL_TEMPLATES[0]}
          primaryColor="#E25319"
          secondaryColor="#121316"
          brandHandle="@mini_littlechanges"
          platform="instagram"
          aspectRatio="4:5"
          design={design}
          assets={assets}
          fullResolution={fullResolution}
        />
      );
      expect(bodyHtml).toContain('data-editorial-spine="right"');
      expect(bodyHtml).toContain('data-editorial-spine="tab"');
      expect(bodyHtml).toContain("background:radial-gradient");
      expect(bodyHtml).toContain("color:#181715");
    }

    const ctaPhotoSlide: CarouselSlide = {
      id: "s3",
      slideNumber: 3,
      role: "cta",
      headline: "用 **RepoStudio** 出品",
      body: "",
      visualDirection: "",
      templateId: "signal-cta",
      patternContent: { action: "收藏這套結構", badge: "少用空泛指令 | 直接開工" },
      surface: { kind: "photo", assetId: "cover-photo-1", dim: 0.5, dimStyle: "light-fade" },
    };
    const ctaHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={ctaPhotoSlide}
        totalSlides={3}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#E25319"
        secondaryColor="#121316"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={design}
        assets={assets}
        fullResolution
      />
    );
    expect(ctaHtml).toContain('data-surface-scrim="light-fade"');
    expect(ctaHtml).toContain("bottom:132px");
    expect(ctaHtml).toContain("rgba(246, 241, 234");
    expect(ctaHtml).toContain("color:#181715");
    expect(ctaHtml).toContain("linear-gradient(to top");

    const ctaNoPhotoHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{ ...ctaPhotoSlide, surface: { kind: "inherit" } }}
        totalSlides={3}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#E25319"
        secondaryColor="#121316"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={design}
        assets={assets}
        fullResolution
      />
    );
    expect(ctaNoPhotoHtml).toContain("justify-content:flex-end");

    const customBrandHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={coverSlide}
        totalSlides={2}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#ffffff"
        secondaryColor="#b7c8c6"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={design}
        assets={assets}
      />
    );
    expect(customBrandHtml).toContain("background:#ffffff");
    expect(customBrandHtml).toContain("color:#121316");
    expect(customBrandHtml).not.toContain("#e25319");

    const nonSpinePhotoHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={{
          ...coverSlide,
          patternContent: { badge: "TESTING | SECOND PILL" },
        }}
        totalSlides={2}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#1D4ED8"
        secondaryColor="#0F172A"
        brandHandle="@yourbrand"
        platform="instagram"
        aspectRatio="4:5"
        design={{ ...design, skinId: "warm-field-guide" }}
        assets={assets}
        fullResolution
      />
    );
    expect(nonSpinePhotoHtml).toContain("border-radius:999px");
    expect(nonSpinePhotoHtml).toContain("color:#FFFFFF");
    expect(nonSpinePhotoHtml).toContain("TESTING");
    expect(nonSpinePhotoHtml).toContain("SECOND PILL");

    expect(resolveBrandTheme(undefined, BUILT_IN_VISUAL_TEMPLATES[0]).skinId).toBe("editorial-spine");

    const darkPlaybookSlide: CarouselSlide = {
      id: "dp-1",
      slideNumber: 2,
      role: "body",
      eyebrow: "Sequence part 2",
      headline: "Keep **zero boxes** on dense steps",
      body: "",
      visualDirection: "",
      templateId: "signal-numbered-list",
      patternContent: {
        startNumber: 3,
        items: [
          { title: "Use hairline rules", body: "Highlight **key phrases** inline." },
          { title: "Continue numbers", body: "Start at 03 cleanly." },
          { title: "End with a hook", body: "Pull readers to the CTA." },
        ],
        takeaway: "Always **bridge** to the next slide.",
      },
    };
    const darkPlaybookHtml = renderToStaticMarkup(
      <SlideCanvas
        slide={darkPlaybookSlide}
        totalSlides={4}
        template={BUILT_IN_VISUAL_TEMPLATES[0]}
        primaryColor="#C96B54"
        secondaryColor="#161210"
        brandHandle="@darwinchan"
        platform="instagram"
        aspectRatio="4:5"
        design={{ ...design, skinId: "midnight-signal" }}
        assets={assets}
        fullResolution
      />
    );
    expect(darkPlaybookHtml).toContain('data-carousel-skin="midnight-signal"');
    expect(darkPlaybookHtml).toContain("radial-gradient(circle at 50% 42%");
    expect(darkPlaybookHtml).toContain("02/04");
    expect(darkPlaybookHtml).toContain("SWIPE →");
    expect(darkPlaybookHtml).toContain('data-ruled-row="numbered"');
    expect(darkPlaybookHtml).toContain(">03<");
    expect(darkPlaybookHtml).toContain(">05<");
    expect(darkPlaybookHtml).toContain("linear-gradient(to top");
  });
});
