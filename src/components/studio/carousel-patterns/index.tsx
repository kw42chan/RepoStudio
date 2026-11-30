import { resolveSlideMedia } from "@/lib/carousel-slide-media";
import { ImageFrame } from "./image-frame";
import { getPattern } from "@/lib/carousel-pattern-registry";
import { resolveSlideColors } from "@/lib/carousel-slide-theme";
import { getExportDimensions } from "@/lib/export-carousel";
import type { ResolvedBrandTheme } from "@/lib/carousel-brand-theme";
import type { CarouselSlide, VisualTemplate, AspectRatio, SlideImageAsset } from "@/lib/types";
import { TextPattern } from "./text-patterns";
import { EvidencePattern } from "./evidence-patterns";
import { headingStyle, bodyStyle, HighlightedText, tintHex, hexLuminance, hexContrastRatio, PhotoSurfaceLayer, EditorialSpineChrome, resolveSkinColors } from "./primitives";

export function PatternSlide({ slide, totalSlides, theme, template, primaryColor, secondaryColor, textColor, useSecondaryAsBackground = false, brandHandle, aspectRatio, platform, assets = [], fullResolution = false }: { slide: CarouselSlide; totalSlides: number; theme: ResolvedBrandTheme; template: VisualTemplate; primaryColor: string; secondaryColor: string; textColor?: string; useSecondaryAsBackground?: boolean; brandHandle: string; aspectRatio: AspectRatio; platform: string; assets?: SlideImageAsset[]; fullResolution?: boolean }) {
  const definition = getPattern(slide.templateId)?.pattern;
  if (!definition) return null;
  const dims = getExportDimensions(aspectRatio); const scale = fullResolution ? 1 : .34;
  const skinId = theme.skinId;
  const isSpine = skinId === "editorial-spine";
  const isSwiss = skinId === "swiss-minimal";
  const isDarkPlaybook = skinId === "midnight-signal";
  const isSoft = skinId === "soft-editorial";
  const spacing = template.referenceStyle?.spacing;
  const basePadding = isSoft ? 76 : spacing === "generous" ? 72 : spacing === "compact" ? 56 : 64;
  const gap = spacing === "compact" ? 22 : isDarkPlaybook ? 24 : 28;
  const rawColors = resolveSlideColors(slide, template, primaryColor, secondaryColor, totalSlides);
  const isPhoto = slide.surface?.kind === "photo";
  const isLightFadePhoto = slide.surface?.kind === "photo" && slide.surface.dimStyle === "light-fade";
  const inheritSurface = !slide.surface || slide.surface.kind === "inherit" || isLightFadePhoto;
  const colors = resolveSkinColors(
    rawColors,
    theme,
    inheritSurface,
    primaryColor,
    secondaryColor,
    textColor,
    useSecondaryAsBackground,
    template.isBuiltIn === false,
    slide.role
  );
  const hero = slide.templateId === "signal-statement" || slide.templateId === "signal-cta";
  const cardTintSource = secondaryColor || colors.accent;
  const panel = isSwiss
    ? (colors.isLight ? "#FFFFFF" : "rgba(255,255,255,0.06)")
    : isSoft
      ? (colors.isLight ? "#FFFFFF" : "rgba(255,255,255,0.09)")
      : isSpine && colors.isLight
        ? "rgba(255, 255, 255, 0.84)"
        : colors.isLight
          ? tintHex(cardTintSource, 0.16, "rgba(0, 0, 0, 0.07)")
          : tintHex(cardTintSource, 0.18, "rgba(255, 255, 255, 0.11)");
  const borderColor = isSwiss
    ? (colors.isLight ? "rgba(0, 0, 0, 0.22)" : "rgba(255, 255, 255, 0.24)")
    : colors.isLight
      ? "rgba(24, 23, 21, 0.08)"
      : "rgba(255, 255, 255, 0.16)";
  const hairline = isSwiss
    ? (colors.isLight ? "rgba(0, 0, 0, 0.28)" : "rgba(255, 255, 255, 0.28)")
    : colors.isLight
      ? "rgba(24, 23, 21, 0.14)"
      : "rgba(255, 255, 255, 0.18)";
  const props = { slide, theme, ink: colors.ink, muted: colors.muted, accent: colors.accent, panel, borderColor, isLight: colors.isLight };
  const textOnly = ["signal-statement","signal-cta","signal-numbered-list","signal-editorial-takeaways","signal-vertical-timeline","signal-horizontal-timeline"].includes(slide.templateId ?? "");
  const media = resolveSlideMedia(slide,assets);
  const image = (id: string) => { const slot = media.find(m => m.slot.id === id); return slot ? <ImageFrame key={id} media={slot}/> : null; };
  const badgePills = slide.patternContent?.badge
    ? slide.patternContent.badge.split(/\s*[|·,]\s*/).filter(Boolean)
    : [];
  const darkSeriesLabel = brandHandle.replace(/^@/, "").trim().toUpperCase() || "PLAYBOOK";
  const darkInitial = (brandHandle.replace(/^@/, "").trim()[0] || "R").toUpperCase();
  const isFinalSlide = slide.slideNumber === totalSlides || slide.role === "cta";

  return <div style={{ width: dims.width*scale, height: dims.height*scale, overflow: "hidden", borderRadius: fullResolution ? 0 : 12 }}>
    <article data-platform={platform} data-carousel-template={slide.templateId} data-carousel-skin={skinId} data-layout="pattern" data-base-gap={gap} data-heading-scale={theme.heading.sizeScale} data-body-scale={theme.body.sizeScale} style={{ width: dims.width, height: dims.height, transform: `scale(${scale})`, transformOrigin: "top left", position: "relative", overflow: "hidden", background: colors.background, color: colors.ink, paddingTop: basePadding, paddingBottom: isSpine ? basePadding + 14 : basePadding, paddingLeft: basePadding, paddingRight: isSpine ? basePadding + 42 : basePadding, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "calc(var(--carousel-gap, " + gap + ") * 1px)", ...bodyStyle(theme) }}>
      <PhotoSurfaceLayer surface={slide.surface} assets={assets} isLight={colors.isLight} canvasColor={colors.background} />
      {isSpine && <EditorialSpineChrome accent={colors.accent} brandHandle={brandHandle} role={slide.role} />}
      {isSoft && <div aria-hidden="true" style={{ position: "absolute", inset: 26, border: `1px solid ${hairline}`, borderRadius: 6, pointerEvents: "none", zIndex: 1 }} />}
      {(!isSpine || !isPhoto) && (
        <header style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: isDarkPlaybook ? 21 : 26, color: colors.muted, fontWeight: isDarkPlaybook ? 700 : 600, letterSpacing: isDarkPlaybook ? "0.14em" : undefined, borderBottom: isSwiss ? `1.5px solid ${hairline}` : undefined, paddingBottom: isSwiss ? 18 : 0 }}>
          <span>{isSpine ? "" : isDarkPlaybook ? darkSeriesLabel : brandHandle}</span>
          {isSpine && slide.role === "cover" ? (
            <span />
          ) : isDarkPlaybook ? (
            <span style={{ border: "1.5px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.04)", borderRadius: 999, padding: "6px 18px", color: colors.ink, letterSpacing: "0.08em", fontVariantNumeric: "tabular-nums" }}>
              {`${String(slide.slideNumber).padStart(2, "0")}/${String(totalSlides).padStart(2, "0")}`}
            </span>
          ) : (
            <span>{`${String(slide.slideNumber).padStart(2, "0")} / ${String(totalSlides).padStart(2, "0")}`}</span>
          )}
        </header>
      )}
      {isPhoto && hero && <div style={{ flex: 1 }} />}
      {!hero && slide.eyebrow && (
        isSpine && colors.isLight ? (
          <div style={{ position: "relative", zIndex: 2, alignSelf: "flex-start" }}>
            <span data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 26, fontWeight: 700, color: colors.ink, background: "#ffffff", border: `1px solid ${borderColor}`, boxShadow: "0 8px 24px rgba(24, 23, 21, 0.06)", borderRadius: 999, padding: "10px 22px", display: "inline-flex", alignItems: "center", gap: 10 }}>
              <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: colors.accent, display: "inline-block" }} />
              <span>{slide.eyebrow}</span>
            </span>
          </div>
        ) : (
          <p data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme, 32), color: colors.accent, fontWeight: isDarkPlaybook ? 700 : 600, fontStyle: isDarkPlaybook ? "italic" : undefined, display: "flex", alignItems: "center", gap: 14 }}>
            {isSpine && <span aria-hidden="true" style={{ display: "inline-block", width: 42, height: 3, background: colors.accent, flexShrink: 0 }} />}
            <span>{slide.eyebrow}</span>
          </p>
        )
      )}
      {!hero && <h2 data-content-text style={{ position: "relative", zIndex: 2, ...headingStyle(theme) }}><HighlightedText text={slide.headline} accent={colors.accent} blockHighlight={isSpine || (isDarkPlaybook && isPhoto)} isLight={colors.isLight} darkMarker={isDarkPlaybook && !isPhoto}/></h2>}
      {!hero && definition.optionalSlots.includes("body") && slide.body && <p data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme), color: colors.muted }}>{slide.body}</p>}
      <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", flex: isPhoto && hero ? undefined : 1, minHeight: 0 }}>
        {textOnly ? <TextPattern {...props} image={image}/> : <EvidencePattern {...props} image={image}/>}
      </div>
      {badgePills.length > 0 && (
        <div style={{ position: "relative", zIndex: 2, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: hero && !isPhoto ? "center" : undefined }}>
          {badgePills.map((pill, idx) => {
            const countMatch = pill.match(/^(.+?)\s*:\s*(\d+)$/);
            if (countMatch) {
              return (
                <span key={idx} data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 26, fontWeight: 700, color: colors.ink, border: `1.5px solid ${colors.isLight ? borderColor : "rgba(255,255,255,0.16)"}`, borderRadius: 18, padding: "10px 20px", background: colors.isLight ? panel : "rgba(255,255,255,0.04)", display: "inline-flex", alignItems: "center", gap: 12 }}>
                  <span>{countMatch[1]}</span>
                  <span style={{ width: 32, height: 32, borderRadius: "50%", background: tintHex(colors.accent, 0.22, "rgba(201, 107, 84, 0.22)"), color: colors.ink, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800 }}>{countMatch[2]}</span>
                </span>
              );
            }
            const customBadgeColor = /^#[0-9a-fA-F]{6}$/.test(slide.patternContent?.badgeColor?.trim() ?? "")
              ? slide.patternContent!.badgeColor!.trim()
              : undefined;
            if (customBadgeColor) {
              return (
                <span key={idx} data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 26, fontWeight: 700, color: customBadgeColor, border: `1.5px solid ${tintHex(customBadgeColor, 0.48, customBadgeColor)}`, borderRadius: 999, padding: "10px 22px", background: colors.isLight ? tintHex(customBadgeColor, 0.08, "rgba(0,0,0,0.04)") : tintHex(customBadgeColor, 0.14, "rgba(0,0,0,0.26)") }}>{pill}</span>
              );
            }
            const bgHex =
              colors.background.match(/#[0-9a-fA-F]{6}/)?.[0] ??
              (colors.isLight ? "#f6f1ea" : "#161210");
            const accentContrast = hexContrastRatio(colors.accent, bgHex) ?? 0;
            const accentReadable = accentContrast >= 4.2 && (colors.isLight || (hexLuminance(colors.accent) ?? 0) >= 0.34);
            const candidates = colors.isLight
              ? ["#0f766e", "#1d4ed8", "#9a3412", "#6d28d9", "#be123c", "#181715"]
              : ["#5eead4", "#fcd34d", "#7dd3fc", "#fda4af", "#d8b4fe", "#ffffff"];
            const highContrastStops = candidates.filter(
              (hex) => (hexContrastRatio(hex, bgHex) ?? 0) >= 3.6
            );
            const fallbackStops = highContrastStops.length > 0
              ? highContrastStops
              : colors.isLight
                ? ["#181715", "#0f766e", "#1e40af"]
                : ["#ffffff", "#5eead4", "#fde047", "#7dd3fc"];
            const autoPalette = accentReadable
              ? [
                  colors.accent,
                  ...fallbackStops.filter((hex) => hex.toLowerCase() !== colors.accent.toLowerCase()),
                ]
              : isPhoto && !colors.isLight
                ? ["#FFFFFF", ...fallbackStops.filter((hex) => hex.toLowerCase() !== "#ffffff")]
                : fallbackStops;
            const pillColor = autoPalette[idx % autoPalette.length];
            const pillBorder =
              pillColor.toLowerCase() === "#ffffff"
                ? "rgba(255, 255, 255, 0.48)"
                : tintHex(pillColor, colors.isLight ? 0.38 : 0.62, pillColor);
            const pillBg = colors.isLight
              ? tintHex(pillColor, 0.1, "rgba(255, 247, 237, 0.94)")
              : "rgba(14, 12, 11, 0.42)";
            return (
              <span key={idx} data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 26, fontWeight: 700, color: pillColor, border: `1.5px solid ${pillBorder}`, borderRadius: 999, padding: "10px 22px", background: pillBg }}>{pill}</span>
            );
          })}
        </div>
      )}
      {(["recommendation","badge","takeaway"] as const).map(key => {
        if (key === "badge" && badgePills.length > 0) return null;
        const val = slide.patternContent?.[key];
        if (!val) return null;
        if (key === "takeaway" && isDarkPlaybook) {
          return <p key={key} data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme, 30), color: colors.ink, fontStyle: "italic", opacity: 0.9 }}><HighlightedText text={val} accent={colors.accent} isLight={colors.isLight} darkMarker /></p>;
        }
        return <p key={key} data-content-text style={{ position: "relative", zIndex: 2, ...bodyStyle(theme,32), color: colors.accent, fontWeight: theme.heading.weight }}>{key === "takeaway" ? `▶ ${val}` : val}</p>;
      })}
      {!isSpine && isDarkPlaybook ? (
        <footer style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 18, fontSize: 22, color: colors.muted, marginTop: isPhoto && hero ? 16 : "auto" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 12, fontWeight: 600 }}>
            <span style={{ width: 28, height: 28, borderRadius: 7, background: colors.accent, color: "#161210", fontWeight: 900, fontSize: 16, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{darkInitial}</span>
            <span>{brandHandle}</span>
          </span>
          <span style={{ fontWeight: 800, letterSpacing: "0.1em", color: isFinalSlide ? colors.muted : colors.accent }}>
            {isFinalSlide ? "SAVE FOR LATER" : "SWIPE →"}
          </span>
        </footer>
      ) : !isSpine ? (
        <footer style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", borderTop: `${isSwiss ? "1.5px" : "1px"} solid ${hairline}`, paddingTop: 18, fontSize: 26, color: colors.muted, marginTop: isPhoto && hero ? 16 : "auto" }}><span>{hero ? (slide.eyebrow ?? "") : brandHandle}</span><span>{slide.slideNumber === totalSlides ? "✓" : "→"}</span></footer>
      ) : null}
    </article>
  </div>;
}
