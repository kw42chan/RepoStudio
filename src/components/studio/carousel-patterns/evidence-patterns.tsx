import type { ReactNode } from "react";
import { bodyStyle, headingStyle, EvidenceFrame, NumberedNode, type PatternRenderProps } from "./primitives";

export function EvidencePattern(props: PatternRenderProps & { image: (id: string) => ReactNode }) {
  const { slide, theme, ink, accent, muted, panel, borderColor, image } = props;
  const content = slide.patternContent ?? {}; const items = content.items ?? [];
  if (slide.templateId === "spec-ab-comparison") return <div data-content-zone style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 24, flex: 1 }}>
    {items.map((item,i) => <EvidenceFrame key={i} panel={panel} accent={accent} borderColor={borderColor} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <span style={{ ...bodyStyle(theme, 32), color: accent, fontWeight: 700 }}>{i === 0 ? "A" : "B"}</span><h3 data-content-text style={{ ...headingStyle(theme, 42), color: ink }}>{item.title}</h3>
      <div style={{ maxHeight: 180 }}>{image(i === 0 ? "example-a" : "example-b")}</div><p data-content-text style={{ ...bodyStyle(theme, 34), color: ink }}>{item.body}</p>
    </EvidenceFrame>)}
  </div>;
  if (slide.templateId === "signal-metric-evidence") return <div data-content-zone style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1, minHeight: 0 }}>
    <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) minmax(180px, 280px)", alignItems: "center", gap: 24 }}>
      <strong data-content-text style={{ ...headingStyle(theme, 84), color: accent, whiteSpace: "nowrap" }}>{content.metric}</strong>
      <p data-content-text style={{ ...bodyStyle(theme, 34), color: ink, fontWeight: 600 }}>{content.unit}</p>
      <div style={{ height: 140, minHeight: 0 }}>{image("evidence-left")}</div>
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, minHeight: 0 }}>
      {items.map((item,i) => <EvidenceFrame key={i} panel={panel} accent={accent} borderColor={borderColor} style={{ padding: "18px 24px" }}>
        <h3 data-content-text style={{ ...headingStyle(theme, 34), color: accent }}>{String(i + 1).padStart(2, "0")} · {item.title}</h3>
        {item.body && <p data-content-text style={{ ...bodyStyle(theme, 32), color: ink, marginTop: 6 }}>{item.body}</p>}
      </EvidenceFrame>)}
    </div>
  </div>;
  if (slide.templateId === "signal-collage-cover") return <div data-content-zone style={{ display: "grid", gridTemplateColumns: "minmax(0,.9fr) minmax(0,1.1fr)", gap: 28, flex: 1, minHeight: 0 }}>
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>{items.map((item,i)=><div key={i}><h3 data-content-text style={headingStyle(theme,36)}>{String(i+1).padStart(2,"0")} / {item.title}</h3><p data-content-text style={{ ...bodyStyle(theme,32), color: muted }}>{item.body}</p></div>)}</div>
    <div style={{ display: "flex", flexDirection: "column", gap: 20, minHeight: 0 }}><div style={{ flex: 1, minHeight: 100 }}>{image("hero-right")}</div><div style={{ display: "flex", gap: 14, maxHeight: 150 }}>{image("support-bottom-center")}{image("support-bottom-right")}</div></div>
  </div>;
  return <div data-content-zone style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1, minHeight: 0 }}>
    <EvidenceFrame panel={panel} accent={accent} borderColor={borderColor}><p data-content-text style={{ ...bodyStyle(theme,36), color: ink }}>{content.prompt}</p></EvidenceFrame>
    <div style={{ textAlign: "center", fontSize: 36, color: accent }}>↓</div>
    <div style={{ flex: 1, minHeight: 100 }}>{image("result-preview")}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 16 }}>{items.map((item,i)=><div key={i}><NumberedNode number={i+1} accent={accent}/><h3 data-content-text style={{ ...headingStyle(theme,32), marginTop: 12 }}>{item.title}</h3><p data-content-text style={{ ...bodyStyle(theme,32), color: ink }}>{item.body}</p></div>)}</div>
  </div>;
}
