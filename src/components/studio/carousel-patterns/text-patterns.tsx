import type { ReactNode } from "react";
import { bodyStyle, headingStyle, NumberedNode, EvidenceFrame, HighlightedText, tintHex, type PatternRenderProps } from "./primitives";

export function TextPattern(props: PatternRenderProps & { image: (id: string) => ReactNode }) {
  const { slide, theme, ink, muted, accent, panel, borderColor, isLight, image } = props;
  const items = slide.patternContent?.items ?? [];
  const body = bodyStyle(theme);
  const isSpine = theme.skinId === "editorial-spine";
  const isDarkPlaybook = theme.skinId === "midnight-signal";
  const isPhoto = slide.surface?.kind === "photo";
  const darkMarker = isDarkPlaybook && !isPhoto;

  if (slide.templateId === "signal-statement" || slide.templateId === "signal-cta") {
    const keyword = slide.patternContent?.keyword?.trim();
    const metric = slide.patternContent?.metric?.trim();
    const unit = slide.patternContent?.unit?.trim();
    const isPosterStatement =
      slide.templateId === "signal-statement" &&
      !isPhoto &&
      Boolean(metric || unit || (isDarkPlaybook && slide.role === "cover"));
    const ctaAlign = slide.patternContent?.align ?? (keyword ? "center" : "left");
    const isCenteredCta =
      slide.templateId === "signal-cta" && ctaAlign === "center";

    if (isCenteredCta) {
      return (
        <div
          data-content-zone
          data-cta-mode="keyword"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: isPhoto ? "flex-end" : "center",
            textAlign: "center",
            gap: 28,
            flex: 1,
          }}
        >
          <h2 data-content-text style={{ ...headingStyle(theme, 66), fontStyle: "italic" }}>
            <HighlightedText text={slide.headline} accent={accent} blockHighlight={isSpine} isLight={isLight} darkMarker={darkMarker} />
          </h2>
          {slide.eyebrow && (
            <p data-content-text style={{ ...bodyStyle(theme, 42), color: muted, fontWeight: 600 }}>
              {slide.eyebrow}
            </p>
          )}
          {keyword && (
            <div
              data-content-text
              style={{
                fontFamily: theme.heading.fontFamily,
                fontWeight: 900,
                fontSize: 112,
                lineHeight: 1.02,
                letterSpacing: "0.02em",
                color: accent,
                padding: "0 20px",
                background: `linear-gradient(to top, ${tintHex(accent, 0.34, "rgba(201, 107, 84, 0.34)")} 44%, transparent 44%)`,
              }}
            >
              {keyword}
            </div>
          )}
          {slide.patternContent?.action && (
            <p data-content-text style={{ ...bodyStyle(theme, 44), lineHeight: 1.35, color: ink, fontWeight: 700, maxWidth: "90%" }}>
              {slide.patternContent.action}
            </p>
          )}
        </div>
      );
    }

    if (isPosterStatement) {
      return (
        <div
          data-content-zone
          data-cover-mode="poster"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 26,
            flex: 1,
          }}
        >
          {slide.eyebrow && (
            <p data-content-text style={{ ...bodyStyle(theme, 38), color: muted, fontWeight: 600 }}>
              {slide.eyebrow}
            </p>
          )}
          {metric && (
            <div
              data-content-text
              style={{
                fontFamily: theme.heading.fontFamily,
                fontWeight: 900,
                fontSize: 156,
                lineHeight: 0.88,
                color: accent,
                letterSpacing: "-0.04em",
              }}
            >
              {metric}
            </div>
          )}
          <h2 data-content-text style={headingStyle(theme, 74)}>
            <HighlightedText text={slide.headline} accent={accent} blockHighlight={isSpine} isLight={isLight} darkMarker={darkMarker} />
          </h2>
          {unit && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <p
                data-content-text
                style={{
                  ...bodyStyle(theme, 36),
                  letterSpacing: "0.20em",
                  fontWeight: 700,
                  color: muted,
                  textTransform: "uppercase",
                }}
              >
                {unit}
              </p>
              <span aria-hidden="true" style={{ width: 112, height: 3, background: accent, borderRadius: 999 }} />
            </div>
          )}
          {slide.body && (
            <p data-content-text style={{ ...bodyStyle(theme, 42), color: muted, maxWidth: "88%" }}>
              {slide.body}
            </p>
          )}
        </div>
      );
    }

    const bottomAnchored =
      isPhoto ||
      slide.templateId === "signal-cta" ||
      slide.role === "cta";
    return <div data-content-zone style={{ display: "flex", flexDirection: "column", justifyContent: bottomAnchored ? "flex-end" : "center", gap: 32, flex: 1 }}>
      {slide.eyebrow && (isSpine || isDarkPlaybook) && (
        <p data-content-text style={{ ...bodyStyle(theme, 38), color: accent, fontWeight: isDarkPlaybook ? 700 : 600, fontStyle: isDarkPlaybook ? "italic" : undefined, display: "flex", alignItems: "center", gap: 14 }}>
          {isSpine && <span aria-hidden="true" style={{ display: "inline-block", width: 42, height: 3, background: accent, flexShrink: 0 }} />}
          <span>{slide.eyebrow}</span>
        </p>
      )}
      <h2 data-content-text style={headingStyle(theme, 80)}><HighlightedText text={slide.headline} accent={accent} blockHighlight={isSpine} isLight={isLight} darkMarker={darkMarker}/></h2>
      {slide.templateId === "signal-cta" ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
          {keyword && (
            <span
              data-content-text
              style={{
                fontFamily: theme.heading.fontFamily,
                fontWeight: 900,
                fontSize: 56,
                lineHeight: 1.05,
                letterSpacing: "0.02em",
                color: accent,
                padding: "0 12px",
                background: `linear-gradient(to top, ${tintHex(accent, 0.34, "rgba(201, 107, 84, 0.34)")} 44%, transparent 44%)`,
              }}
            >
              {keyword}
            </span>
          )}
          <div data-content-text style={{ ...bodyStyle(theme, 46), color: accent, fontWeight: theme.heading.weight }}>{slide.patternContent?.action}</div>
        </div>
      ) : slide.body && <p data-content-text style={{ ...body, color: isPhoto ? ink : muted }}>{slide.body}</p>}
    </div>;
  }
  if (slide.templateId === "signal-horizontal-timeline") {
    const slotImages = [1, 2, 3, 4, 5].map((n) => image(`timeline-${n}`));
    const lastImageCount = slotImages.reduce<number>((last, node, idx) => (node ? idx + 1 : last), 0);
    const count = Math.max(items.length, lastImageCount, 3);
    const nodes = Array.from({ length: count }, (_, i) => items[i] ?? { title: "", body: "" });
    return <div data-content-zone style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 44 }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${count}, minmax(0,1fr))`, gap: 16, position: "relative" }}>
        <div style={{ position: "absolute", top: 26, left: 26, right: 26, borderTop: `5px solid ${accent}` }}/>
        {nodes.map((item, i) => {
          const slotImage = slotImages[i];
          return <div key={i} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 24, paddingTop: 0, minWidth: 0 }}>
            <NumberedNode number={i+1} accent={accent}/>
            {slotImage && <div style={{ width: "100%", height: 110, minHeight: 0 }}>{slotImage}</div>}
            {item.title && <h3 data-content-text style={{ ...headingStyle(theme,36), marginTop: i % 2 ? 48 : 0 }}>{item.title}</h3>}
            {item.body && <p data-content-text style={bodyStyle(theme, 32)}>{item.body}</p>}
          </div>;
        })}
      </div>
      {slide.patternContent?.outcome && <p data-content-text style={{ ...body, color: accent }}>{slide.patternContent.outcome}</p>}
    </div>;
  }
  const timeline = slide.templateId === "signal-vertical-timeline";
  const takeaways = slide.templateId === "signal-editorial-takeaways";
  const startNumber = Math.max(1, Number(slide.patternContent?.startNumber ?? 1) || 1);
  const ruled = takeaways || isDarkPlaybook;
  return <div data-content-zone style={{ display: "flex", flexDirection: "column", justifyContent: ruled ? "center" : "space-evenly", gap: ruled ? 0 : 20, flex: 1, position: "relative" }}>
    {timeline && <div aria-hidden="true" style={{ position: "absolute", left: 38, top: 26, bottom: 26, borderLeft: `4px solid ${accent}` }}/>}
    {items.map((item,i) => timeline ? (
      <EvidenceFrame key={i} panel="transparent" style={{ padding: "0 0 0 12px", position: "relative" }}>
        <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
          <NumberedNode number={i+1} accent={accent}/><div style={{ minWidth: 0, flex: 1 }}><h3 data-content-text style={{ ...headingStyle(theme, 38), color: ink }}>{item.title}</h3>{item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: muted, marginTop: 8 }}>{item.body}</p>}</div>
        </div>
      </EvidenceFrame>
    ) : takeaways ? (
      <div
        key={i}
        data-ruled-row="takeaway"
        style={{
          padding: items.length <= 2 ? "40px 0" : "30px 0",
          borderTop: `1px solid ${borderColor}`,
          borderBottom: i === items.length - 1 ? `1px solid ${borderColor}` : undefined,
          display: "flex",
          alignItems: "flex-start",
          gap: 24,
        }}
      >
        <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: "50%", background: accent, flexShrink: 0, marginTop: 14 }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 data-content-text style={{ ...headingStyle(theme, 38), color: ink }}>{item.title}</h3>
          {item.body && <p data-content-text style={{ ...bodyStyle(theme, 30), color: muted, marginTop: 8 }}><HighlightedText text={item.body} accent={accent} isLight={isLight} darkMarker={darkMarker} /></p>}
        </div>
      </div>
    ) : isDarkPlaybook ? (
      <div
        key={i}
        data-ruled-row="numbered"
        style={{
          padding: "32px 0",
          borderTop: "1px solid rgba(255, 255, 255, 0.10)",
          borderBottom: i === items.length - 1 ? "1px solid rgba(255, 255, 255, 0.10)" : undefined,
          display: "flex",
          alignItems: "flex-start",
          gap: 28,
        }}
      >
        <span style={{ fontSize: 44, fontWeight: 900, lineHeight: 1, color: accent, fontVariantNumeric: "tabular-nums", width: 64, flexShrink: 0, paddingTop: 4 }}>{String(startNumber + i).padStart(2, "0")}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 data-content-text style={{ ...headingStyle(theme, 38), color: ink }}>{item.title}</h3>
          {item.body && <p data-content-text style={{ ...bodyStyle(theme, 30), color: muted, marginTop: 8 }}><HighlightedText text={item.body} accent={accent} isLight={isLight} darkMarker={darkMarker} /></p>}
        </div>
      </div>
    ) : isSpine ? (
      <EvidenceFrame key={i} panel={panel} borderColor={borderColor} soft style={{ padding: "24px 28px", position: "relative", display: "flex", alignItems: "flex-start", gap: 20 }}>
        <span style={{ width: 48, height: 48, borderRadius: 14, background: tintHex(accent, 0.14, "rgba(226, 83, 25, 0.14)"), color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800, flexShrink: 0 }}>{String(startNumber + i).padStart(2, "0")}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 data-content-text style={{ ...headingStyle(theme, 36), color: ink }}>{item.title}</h3>
          {item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: muted, marginTop: 8 }}>{item.body}</p>}
        </div>
      </EvidenceFrame>
    ) : (
      <EvidenceFrame key={i} panel={panel} accent={accent} borderColor={borderColor} style={{ padding: "22px 26px", position: "relative" }}>
        <h3 data-content-text style={{ ...headingStyle(theme, 36), color: accent }}>{String(startNumber + i).padStart(2, "0")} · {item.title}</h3>
        {item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: ink, marginTop: 8 }}>{item.body}</p>}
      </EvidenceFrame>
    ))}
  </div>;
}
