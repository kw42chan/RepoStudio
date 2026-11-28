import { resolveSlideMedia } from "@/lib/carousel-slide-media";
import { ImageFrame } from "./image-frame";
import { getPattern } from "@/lib/carousel-pattern-registry";
import { resolveSlideColors } from "@/lib/carousel-slide-theme";
import { getExportDimensions } from "@/lib/export-carousel";
import type { ResolvedBrandTheme } from "@/lib/carousel-brand-theme";
import type { CarouselSlide, VisualTemplate, AspectRatio, SlideImageAsset } from "@/lib/types";
import { TextPattern } from "./text-patterns";
import { EvidencePattern } from "./evidence-patterns";
import { headingStyle, bodyStyle, HighlightedText, tintHex, PhotoSurfaceLayer, EditorialSpineChrome, resolveSkinColors } from "./primitives";

export function PatternSlide({ slide, totalSlides, theme, template, primaryColor, secondaryColor, textColor, useSecondaryAsBackground = false, brandHandle, aspectRatio, platform, assets = [], fullResolution = false }: { slide: CarouselSlide; totalSlides: number; theme: ResolvedBrandTheme; template: VisualTemplate; primaryColor: string; secondaryColor: string; textColor?: string; useSecondaryAsBackground?: boolean; brandHandle: string; aspectRatio: AspectRatio; platform: string; assets?: SlideImageAsset[]; fullResolution?: boolean }) {
  const definition = getPattern(slide.templateId)?.pattern;
  if (!definition) return null;
  const dims = getExportDimensions(aspectRatio); const scale = fullResolution ? 1 : .34;
  const skinId = theme.skinId;
  const isSpine = skinId === "editorial-spine";
  const isSwiss = skinId === "swiss-minimal";
  const isSoft = skinId === "soft-editorial";
  const spacing = template.referenceStyle?.spacing;
  const basePadding = isSoft ? 76 : spacing === "generous" ? 72 : spacing === "compact" ? 56 : 64;
  const gap = spacing === "compact" ? 22 : 28;
  const rawColors = resolveSlideColors(slide, template, primaryColor, secondaryColor, totalSlides);
  const inheritSurface = !slide.surface || slide.surface.kind === "inherit";
  const isPhoto = slide.surface?.kind === "photo";
  const colors = resolveSkinColors(
    rawColors,
    theme,
    inheritSurface,
    primaryColor,
    secondaryColor,
    textColor,
    useSecondaryAsBackground,
    template.isBuiltIn === false
  );
  const hero = slide.templateId === "signal-statement" || slide.templateId === "signal-cta";
  const cardTintSource = secondaryColor || colors.accent;
  const panel = isSwiss
    ? (colors.isLight ? "#FFFFFF" : "rgba(255,255,255,0.06)")
    : isSoft
      ? (colors.isLight ? "#FFFFFF" : "rgba(255,255,255,0.09)")
      : colors.isLight
        ? tintHex(cardTintSource, 0.16, "rgba(0, 0, 0, 0.07)")
        : tintHex(cardTintSource, 0.18, "rgba(255, 255, 255, 0.11)");
  const borderColor = isSwiss
    ? (colors.isLight ? "rgba(0, 0, 0, 0.22)" : "rgba(255, 255, 255, 0.24)")
    : colors.isLight
      ? "rgba(0, 0, 0, 0.09)"
      : "rgba(255, 255, 255, 0.16)";
  const hairline = isSwiss
    ? (colors.isLight ? "rgba(0, 0, 0, 0.28)" : "rgba(255, 255, 255, 0.28)")
    : colors.isLight
      ? "rgba(0, 0, 0, 0.16)"
      : "rgba(255, 255, 255, 0.18)";
  const props = { slide, theme, ink: colors.ink, muted: colors.muted, accent: colors.accent, panel, borderColor, isLight: colors.isLight };
  const textOnly = ["signal-statement","signal-cta","signal-numbered-list","signal-vertical-timeline","signal-horizontal-timeline"].includes(slide.templateId ?? "");
  const media = resolveSlideMedia(slide,assets);
  const image = (id: string) => { const slot = media.find(m => m.slot.id === id); return slot ? <ImageFrame key={id} media={slot}/> : null; };
  const badgePills = isSpine && slide.patternContent?.badge
    ? slide.patternContent.badge.split(/\s*[|·,]\s*/).filter(Boolean)
    : [];

  return <div style={{ width: dims.width*scale, height: dims.height*scale, overflow: "hidden", borderRadius: fullResolution ? 0 : 12 }}>
    <article data-platform={platform} data-carousel-template={slide.templateId} data-carousel-skin={skinId} data-layout="pattern" data-base-gap={gap} data-heading-scale={theme.heading.sizeScale} data-body-scale={theme.body.sizeScale} style={{ width: dims.width, height: dims.height, transform: `scale(${scale})`, transformOrigin: "top left", position: "relative", overflow: "hidden", background: colors.background, color: colors.ink, paddingTop: basePadding, paddingBottom: isSpine ? basePadding + 10 : basePadding, paddingLeft: basePadding, paddingRight: isSpine ? basePadding + 42 : basePadding, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "calc(var(--carousel-gap, " + gap + ") * 1px)", ...bodyStyle(theme) }}>
      <PhotoSurfaceLayer surface={slide.surface} assets={assets} />
      {isSpine && <EditorialSpineChrome accent={colors.accent} brandHandle={brandHandle} />}
      {isSoft && <div aria-hidden="true" style={{ position: "absolute", inset: 26, border: `1px solid ${hairline}`, borderRadius: 6, pointerEvents: "none", zIndex: 1 }} />}
      <header style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", fontSize: 26, color: colors.muted, fontWeight: 600, borderBottom: isSwiss ? `1px solid ${hairline}` : undefined, paddingBottom: isSwiss ? 18 : 0 }}>
        <span>{isSpine ? "" : brandHandle}</span>
        <span>{String(slide.slideNumber).padStart(2, "0")} / {String(totalSlides).padStart(2, "0")}</span>
      </header>
      {isPhoto && hero && <div style={{ flex: 1 }} />}
      {!hero && slide.eyebrow && (
        <p data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme, 32), color: colors.accent, fontWeight: 600, display: "flex", alignItems: "center", gap: 14 }}>
          {isSpine && <span aria-hidden="true" style={{ display: "inline-block", width: 42, height: 3, background: colors.accent, flexShrink: 0 }} />}
          <span>{slide.eyebrow}</span>
        </p>
      )}
      {!hero && <h2 data-content-text style={{ position: "relative", zIndex: 2, ...headingStyle(theme) }}><HighlightedText text={slide.headline} accent={colors.accent} blockHighlight={isSpine}/></h2>}
      {!hero && definition.optionalSlots.includes("body") && slide.body && <p data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme), color: colors.muted }}>{slide.body}</p>}
      <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", flex: isPhoto && hero ? undefined : 1, minHeight: 0 }}>
        {textOnly ? <TextPattern {...props} image={image}/> : <EvidencePattern {...props} image={image}/>}
      </div>
      {badgePills.length > 0 && (
        <div style={{ position: "relative", zIndex: 2, display: "flex", flexWrap: "wrap", gap: 14 }}>
          {badgePills.map((pill, idx) => (
            <span key={idx} data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 28, color: idx === 0 ? colors.accent : colors.ink, border: `1.5px solid ${idx === 0 ? colors.accent : hairline}`, borderRadius: 999, padding: "8px 22px", background: "rgba(0,0,0,0.22)" }}>{pill}</span>
          ))}
        </div>
      )}
      {(["recommendation","badge","takeaway"] as const).map(key => {
        if (key === "badge" && badgePills.length > 0) return null;
        return slide.patternContent?.[key] ? <p key={key} data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme,32), color: colors.accent, fontWeight: theme.heading.weight }}>{key === "takeaway" ? `▶ ${slide.patternContent[key]}` : slide.patternContent[key]}</p> : null;
      })}
      <footer style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", borderTop: `1px solid ${hairline}`, paddingTop: 18, fontSize: 26, color: colors.muted, marginTop: isPhoto && hero ? 16 : "auto" }}><span>{hero ? (slide.eyebrow ?? "") : brandHandle}</span><span>{slide.slideNumber === totalSlides ? "✓" : "→"}</span></footer>
    </article>
  </div>;
}
