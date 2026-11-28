import type { CSSProperties, ReactNode } from "react";
import type { CarouselSlide, SlideImageAsset, SlideSurface } from "@/lib/types";
import type { ResolvedBrandTheme } from "@/lib/carousel-brand-theme";
import type { ResolvedSlideColors } from "@/lib/carousel-slide-theme";
import type { CarouselSkinId } from "@/lib/carousel-fonts";

const SKIN_DEFAULTS: Record<
  CarouselSkinId,
  { background: string; ink: string; muted: string; accent: string; isLight: boolean }
> = {
  "editorial-spine": {
    background: "#121316",
    ink: "#FFFFFF",
    muted: "rgba(255,255,255,0.78)",
    accent: "#e25319",
    isLight: false,
  },
  "warm-field-guide": {
    background: "#F3EFE6",
    ink: "#181715",
    muted: "#66615A",
    accent: "#9c6526",
    isLight: true,
  },
  "swiss-minimal": {
    background: "#FAF9F6",
    ink: "#111111",
    muted: "#575550",
    accent: "#d9381e",
    isLight: true,
  },
  "midnight-signal": {
    background: "#0E1117",
    ink: "#F4F5F7",
    muted: "rgba(244,245,247,0.74)",
    accent: "#38bdf8",
    isLight: false,
  },
  "soft-editorial": {
    background: "#F6F3EE",
    ink: "#1E1C1A",
    muted: "#6B655E",
    accent: "#7c5a3c",
    isLight: true,
  },
};

function hexLuminance(color: string): number | undefined {
  const clean = color.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return undefined;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Returns crisp dark or white text ink for any solid #RRGGBB accent fill (tabs, highlight blocks). */
export function contrastInk(hex: string): string {
  const lum = hexLuminance(hex);
  if (lum === undefined) return "#FFFFFF";
  return lum > 0.52 ? "#121316" : "#FFFFFF";
}

function normalizeHex(color: string | undefined): string | undefined {
  const clean = color?.trim().replace(/^#/, "");
  if (!clean || !/^[0-9a-fA-F]{6}$/.test(clean)) return undefined;
  return `#${clean.toLowerCase()}`;
}

/**
 * Applies the brand's selected carousel skin canvas while letting the brand's
 * Primary (Accent), Secondary (Background), and optional Text color override template/skin colors.
 */
export function resolveSkinColors(
  raw: ResolvedSlideColors,
  theme: Pick<ResolvedBrandTheme, "skinId" | "hasExplicitSkin">,
  inheritSurface: boolean,
  brandPrimary?: string,
  brandSecondary?: string,
  textColorOverride?: string,
  useSecondaryAsBackground = false,
  preserveTemplateColors = false
): ResolvedSlideColors {
  const customInk = normalizeHex(textColorOverride);
  if (preserveTemplateColors && inheritSurface) {
    return customInk
      ? { ...raw, ink: customInk, muted: tintHex(customInk, 0.74, raw.muted) }
      : raw;
  }
  if (!theme.hasExplicitSkin) {
    if (!customInk) return raw;
    return {
      ...raw,
      ink: customInk,
      muted: tintHex(customInk, 0.72, raw.muted),
    };
  }
  const preset = SKIN_DEFAULTS[theme.skinId];
  const primary = normalizeHex(brandPrimary);
  const secondary = normalizeHex(brandSecondary);

  let base: ResolvedSlideColors;
  if (inheritSurface && useSecondaryAsBackground && secondary) {
    const bgLum = hexLuminance(secondary) ?? 0.1;
    const isLight = bgLum > 0.62;
    base = {
      ...raw,
      background: secondary,
      ink: isLight ? "#181715" : "#FFFFFF",
      muted: isLight ? "#575550" : "rgba(255,255,255,0.8)",
      isLight,
      ground: isLight ? "light" : "dark",
    };
  } else if (inheritSurface) {
    base = {
      ...raw,
      background: preset.background,
      ink: preset.ink,
      muted: preset.muted,
      isLight: preset.isLight,
      ground: preset.isLight ? "light" : "dark",
    };
  } else {
    base = raw;
  }

  const primaryLum = primary ? hexLuminance(primary) : undefined;
  const secondaryLum = secondary ? hexLuminance(secondary) : undefined;

  const primaryVisible =
    primary !== undefined &&
    primaryLum !== undefined &&
    (base.isLight ? primaryLum < 0.88 : primaryLum > 0.08);
  const secondaryVisible =
    !useSecondaryAsBackground &&
    secondary !== undefined &&
    secondaryLum !== undefined &&
    (base.isLight ? secondaryLum < 0.88 : secondaryLum > 0.08);

  const accent = primaryVisible
    ? primary!
    : secondaryVisible
      ? secondary!
      : primary ?? preset.accent;

  const ink = customInk ?? base.ink;
  const muted = customInk ? tintHex(customInk, 0.74, base.muted) : base.muted;

  return { ...base, accent, ink, muted };
}

export interface PatternRenderProps {
  slide: CarouselSlide;
  theme: ResolvedBrandTheme;
  ink: string;
  muted: string;
  accent: string;
  panel: string;
  borderColor: string;
  isLight: boolean;
}
/** Returns an rgba() tint from a #RRGGBB hex string for html-to-image/PDF safety. */
export function tintHex(hex: string, alpha: number, fallback: string): string {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
/** Renders a full-bleed background photo with adjustable dark scrim for cover slides. */
export function PhotoSurfaceLayer({
  surface,
  assets = [],
}: {
  surface?: SlideSurface;
  assets?: SlideImageAsset[];
}) {
  if (surface?.kind !== "photo") return null;
  const asset = assets.find((item) => item.id === surface.assetId);
  const dim = Math.min(0.9, Math.max(0, surface.dim ?? 0.55));
  const dimStyle = surface.dimStyle ?? "bottom-gradient";
  const fx = Math.min(1, Math.max(0, surface.focalPoint?.x ?? 0.5));
  const fy = Math.min(1, Math.max(0, surface.focalPoint?.y ?? 0.35));
  const zoom = Math.min(2.5, Math.max(1, surface.zoom ?? 1));
  const scrimBackground =
    dim === 0
      ? "transparent"
      : dimStyle === "uniform"
        ? `rgba(8, 10, 14, ${dim})`
        : `linear-gradient(to top, rgba(8, 10, 14, ${Math.min(0.96, dim * 1.55)}) 0%, rgba(8, 10, 14, ${Math.min(0.9, dim * 1.22)}) 44%, rgba(8, 10, 14, ${Math.min(0.55, dim * 0.42)}) 72%, rgba(8, 10, 14, ${Math.min(0.35, dim * 0.2)}) 100%)`;

  return (
    <>
      {asset && (
        <img
          src={asset.url}
          alt=""
          data-surface-photo={asset.id}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: `${fx * 100}% ${fy * 100}%`,
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${fx * 100}% ${fy * 100}%`,
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
      )}
      <div
        aria-hidden="true"
        data-surface-scrim={dimStyle}
        style={{
          position: "absolute",
          inset: 0,
          background: scrimBackground,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
    </>
  );
}
/** Right-edge accent spine + vertical handle tab + bottom accent bar for the Editorial Spine skin. */
export function EditorialSpineChrome({
  accent,
  brandHandle,
}: {
  accent: string;
  brandHandle: string;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        data-editorial-spine="right"
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: 28,
          background: accent,
          zIndex: 8,
          pointerEvents: "none",
        }}
      />
      <div
        aria-hidden="true"
        data-editorial-spine="bottom"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 18,
          background: accent,
          zIndex: 8,
          pointerEvents: "none",
        }}
      />
      {brandHandle && (
        <div
          aria-hidden="true"
          data-editorial-spine="tab"
          style={{
            position: "absolute",
            right: 28,
            top: 76,
            width: 56,
            height: 256,
            borderTopLeftRadius: 18,
            borderBottomLeftRadius: 18,
            background: accent,
            color: contrastInk(accent),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            zIndex: 8,
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              display: "inline-block",
              transform: "rotate(90deg)",
              whiteSpace: "nowrap",
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "0.04em",
            }}
          >
            {brandHandle}
          </span>
        </div>
      )}
    </>
  );
}
/** Editorial emphasis stays plain text; no HTML from generated content is executed. */
export function HighlightedText({
  text,
  accent,
  blockHighlight = false,
}: {
  text: string;
  accent: string;
  blockHighlight?: boolean;
}) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <mark
            key={index}
            style={
              blockHighlight
                ? {
                    background: accent,
                    color: contrastInk(accent),
                    padding: "4px 16px",
                    borderRadius: 10,
                    display: "inline-block",
                    lineHeight: 1.15,
                  }
                : { background: "transparent", color: accent }
            }
          >
            {part.slice(2, -2)}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}
export function headingStyle(theme: ResolvedBrandTheme, size = 60): CSSProperties {
  return { margin: 0, fontFamily: theme.heading.fontFamily, fontWeight: theme.heading.weight, fontSize: `max(32px, calc(${size}px * var(--carousel-heading-scale, ${theme.heading.sizeScale})))`, lineHeight: 1.15, overflowWrap: "anywhere", whiteSpace: "pre-wrap", lineBreak: "strict" };
}
export function bodyStyle(theme: ResolvedBrandTheme, size = 36): CSSProperties {
  return { margin: 0, fontFamily: theme.body.fontFamily, fontWeight: theme.body.weight, fontSize: `max(32px, calc(${size}px * var(--carousel-body-scale, ${theme.body.sizeScale})))`, lineHeight: 1.4, overflowWrap: "anywhere", whiteSpace: "pre-wrap", lineBreak: "strict" };
}
export function EvidenceFrame({
  children,
  panel,
  accent,
  borderColor,
  style,
}: {
  children: ReactNode;
  panel: string;
  accent?: string;
  borderColor?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      data-card-frame="editorial"
      style={{
        background: panel,
        borderRadius: 4,
        border: borderColor ? `1px solid ${borderColor}` : undefined,
        borderLeft: accent ? `6px solid ${accent}` : undefined,
        padding: "20px 24px",
        minWidth: 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
export function NumberedNode({ number, accent }: { number: number; accent: string }) {
  return <span style={{ width: 52, height: 52, display: "inline-flex", flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: "50%", background: accent, color: "white", fontSize: 28, fontWeight: 700 }}>{number}</span>;
}
export function MissingImage({ label }: { label: string }) {
  return <div style={{ display: "flex", height: "100%", minHeight: 120, alignItems: "center", justifyContent: "center", border: "2px dashed currentColor", borderRadius: 22, fontSize: 30, opacity: .6 }}>Add {label.replaceAll("-", " ")}</div>;
}
