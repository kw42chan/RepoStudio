import type { ReactNode } from "react";
import { bodyStyle, headingStyle, EvidenceFrame, NumberedNode, tintHex, type PatternRenderProps } from "./primitives";

export function EvidencePattern(props: PatternRenderProps & { image: (id: string) => ReactNode }) {
  const { slide, theme, ink, accent, muted, panel, borderColor, isLight, image } = props;
  const content = slide.patternContent ?? {}; const items = content.items ?? [];
  const isSpine = theme.skinId === "editorial-spine";
  if (slide.templateId === "signal-annotated-example") {
    const hasExample = Boolean(content.exampleTitle || content.exampleBody || content.exampleNote || content.stampLabel);
    const bubbleBg = isLight ? "#eae4dc" : "rgba(255,255,255,0.09)";
    const stampColor = isLight ? "#dc4c1f" : accent;
    return <div data-content-zone style={{ display: "flex", flexDirection: "column", gap: 22, flex: 1, minHeight: 0, justifyContent: "center" }}>
      {hasExample && (
        <div data-annotated-example="bubble" style={{ position: "relative", background: bubbleBg, border: `1px solid ${borderColor}`, borderRadius: 24, padding: "28px 34px 36px", boxShadow: isLight ? "0 14px 34px rgba(24, 23, 21, 0.07)" : undefined }}>
          {content.exampleTitle && <p data-content-text style={{ ...headingStyle(theme, 32), color: ink, marginBottom: 10 }}>{content.exampleTitle}</p>}
          {content.exampleBody && <p data-content-text style={{ ...bodyStyle(theme, 32), color: ink, opacity: 0.9 }}>{content.exampleBody}</p>}
          {content.exampleNote && <p data-content-text style={{ ...bodyStyle(theme, 32), fontSize: 26, color: isLight ? "#2563eb" : accent, marginTop: 12, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{content.exampleNote}</p>}
          {content.stampLabel && (
            <span data-annotated-stamp style={{ position: "absolute", right: 28, bottom: 18, border: `3px solid ${stampColor}`, color: stampColor, background: isLight ? "rgba(246, 241, 234, 0.92)" : "rgba(18, 19, 22, 0.85)", borderRadius: 12, padding: "4px 24px", fontSize: 26, fontWeight: 800, letterSpacing: "0.12em", transform: "rotate(7deg)", textTransform: "uppercase" }}>
              {content.stampLabel}
            </span>
          )}
        </div>
      )}
      {items.length > 0 && (
        <EvidenceFrame panel={panel} borderColor={borderColor} soft={isSpine} accent={isSpine ? undefined : accent} style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {items.map((item, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 18 }}>
              <span style={{ width: 46, height: 46, borderRadius: 14, background: tintHex(accent, 0.14, "rgba(226, 83, 25, 0.14)"), color: accent, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800, flexShrink: 0 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3 data-content-text style={{ ...headingStyle(theme, 32), color: ink }}>{item.title}</h3>
                {item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: muted, marginTop: 4 }}>{item.body}</p>}
              </div>
            </div>
          ))}
        </EvidenceFrame>
      )}
    </div>;
  }
  if (slide.templateId === "spec-ab-comparison") {
    const cards = items.length ? items : [{ title: "", body: "" }, { title: "", body: "" }];
    return <div data-content-zone style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 24, flex: 1, minHeight: 0 }}>
      {cards.map((item,i) => {
        const slotImage = image(i === 0 ? "example-a" : "example-b");
        return <EvidenceFrame key={i} panel={panel} accent={isSpine ? undefined : accent} borderColor={borderColor} soft={isSpine} style={{ display: "flex", flexDirection: "column", gap: 20, minHeight: 0 }}>
          <span style={{ ...bodyStyle(theme, 32), color: accent, fontWeight: 700 }}>{i === 0 ? "A" : "B"}</span>
          {item.title && <h3 data-content-text style={{ ...headingStyle(theme, 42), color: ink }}>{item.title}</h3>}
          {slotImage && <div style={{ height: 180, minHeight: 0 }}>{slotImage}</div>}
          {item.body && <p data-content-text style={{ ...bodyStyle(theme, 34), color: ink }}>{item.body}</p>}
        </EvidenceFrame>;
      })}
    </div>;
  }
  if (slide.templateId === "signal-metric-evidence") return <div data-content-zone style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1, minHeight: 0 }}>
    <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) minmax(180px, 280px)", alignItems: "center", gap: 24 }}>
      <strong data-content-text style={{ ...headingStyle(theme, 84), color: accent, whiteSpace: "nowrap" }}>{content.metric}</strong>
      <p data-content-text style={{ ...bodyStyle(theme, 34), color: ink, fontWeight: 600 }}>{content.unit}</p>
      <div style={{ height: 140, minHeight: 0 }}>{image("evidence-left")}</div>
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, minHeight: 0 }}>
      {items.map((item,i) => <EvidenceFrame key={i} panel={panel} accent={isSpine ? undefined : accent} borderColor={borderColor} soft={isSpine} style={{ padding: "18px 24px" }}>
        <h3 data-content-text style={{ ...headingStyle(theme, 34), color: accent }}>{String(i + 1).padStart(2, "0")} · {item.title}</h3>
        {item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: ink, marginTop: 6 }}>{item.body}</p>}
      </EvidenceFrame>)}
    </div>
  </div>;
  if (slide.templateId === "signal-collage-cover") {
    const bottomCenter = image("support-bottom-center");
    const bottomRight = image("support-bottom-right");
    return <div data-content-zone style={{ display: "grid", gridTemplateColumns: "minmax(0,.9fr) minmax(0,1.1fr)", gap: 28, flex: 1, minHeight: 0 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>{items.map((item,i)=><div key={i}><h3 data-content-text style={headingStyle(theme,36)}>{String(i+1).padStart(2,"0")} / {item.title}</h3><p data-content-text style={{ ...bodyStyle(theme,32), color: muted }}>{item.body}</p></div>)}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20, minHeight: 0 }}>
        <div style={{ flex: 1, minHeight: 100 }}>{image("hero-right")}</div>
        {(bottomCenter || bottomRight) && <div style={{ display: "flex", gap: 14, height: 150, minHeight: 0 }}>{bottomCenter}{bottomRight}</div>}
      </div>
    </div>;
  }
  return <div data-content-zone style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1, minHeight: 0 }}>
    <EvidenceFrame panel={panel} accent={accent} borderColor={borderColor}><p data-content-text style={{ ...bodyStyle(theme,36), color: ink }}>{content.prompt}</p></EvidenceFrame>
    <div style={{ textAlign: "center", fontSize: 36, color: accent }}>↓</div>
    <div style={{ flex: 1, minHeight: 100 }}>{image("result-preview")}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 16 }}>{items.map((item,i)=><div key={i}><NumberedNode number={i+1} accent={accent}/><h3 data-content-text style={{ ...headingStyle(theme,32), marginTop: 12 }}>{item.title}</h3><p data-content-text style={{ ...bodyStyle(theme,32), color: ink }}>{item.body}</p></div>)}</div>
  </div>;
}
