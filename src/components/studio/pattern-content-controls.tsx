"use client";
import { getPattern, patternContentWarnings } from "@/lib/carousel-pattern-registry";
import type { CarouselSlide } from "@/lib/types";
import { Button } from "@/components/ui/button";

const FIELD_LABELS: Record<string, string> = {
  badge: "Footer pills (separate with |, optional Label:2 counts)",
  startNumber: "Start number (e.g. 1 or 4)",
  keyword: "Trigger keyword (optional, e.g. TEMPLATE)",
  takeaway: "Bottom transition hook / takeaway",
  unit: "Tracked subhead / unit",
  exampleTitle: "Example title",
  exampleBody: "Example quote / mockup text",
  exampleNote: "Example note / highlight line",
  stampLabel: "Corner stamp (e.g. AVOID, MYTH, FAKE)",
};

const SINGLE_LINE_FIELDS = new Set([
  "metric",
  "unit",
  "startNumber",
  "keyword",
  "badge",
  "exampleTitle",
  "exampleNote",
  "stampLabel",
]);

export function PatternContentControls({ slide, onChange }: { slide: CarouselSlide; onChange: (slide: CarouselSlide) => void }) {
  const pattern = getPattern(slide.templateId)?.pattern;
  if (!pattern) return null;
  const content = slide.patternContent ?? {};
  const update = (next: typeof content) => onChange({ ...slide, patternContent: next });
  const items = content.items ?? [];
  const fields = [...pattern.requiredSlots, ...pattern.optionalSlots].filter(key => !["headline","body","items"].includes(key));
  const isCtaPattern = slide.templateId === "signal-cta";
  const ctaAlign = content.align ?? (content.keyword?.trim() ? "center" : "left");
  return <fieldset className="rounded border p-3 space-y-3"><legend className="px-1 text-sm font-medium">Layout content</legend>
    {isCtaPattern && (
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">CTA alignment</span>
        <div className="inline-flex rounded-md border bg-background p-0.5">
          {(["left", "center"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={ctaAlign === mode}
              onClick={() => update({ ...content, align: mode })}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${ctaAlign === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {mode === "left" ? "Bottom" : "Centered"}
            </button>
          ))}
        </div>
      </div>
    )}
    {fields.map(key => {
      const label = FIELD_LABELS[key] ?? key.replaceAll("-", " ");
      const value = String(content[key as keyof typeof content] ?? "");
      return <div key={key} className="space-y-1.5">
        <label className="block text-xs space-y-1">{label}
          {SINGLE_LINE_FIELDS.has(key) ? (
            <input
              type={key === "startNumber" ? "number" : "text"}
              min={key === "startNumber" ? 1 : undefined}
              max={key === "startNumber" ? 99 : undefined}
              className="block w-full rounded border bg-background p-2"
              value={value}
              onChange={(e) =>
                update({
                  ...content,
                  [key]:
                    key === "startNumber"
                      ? e.target.value
                        ? Math.max(1, Math.min(99, Math.trunc(Number(e.target.value) || 1)))
                        : undefined
                      : e.target.value,
                })
              }
            />
          ) : (
            <textarea className="block w-full rounded border bg-background p-2" value={value} onChange={e => update({ ...content, [key]: e.target.value })}/>
          )}
        </label>
        {key === "badge" && String(content.badge ?? "").trim() && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Pill text color</span>
            <input
              type="color"
              aria-label="Pill text color picker"
              value={/^#[0-9a-fA-F]{6}$/.test(content.badgeColor ?? "") ? content.badgeColor : "#ffffff"}
              onChange={(e) => update({ ...content, badgeColor: e.target.value })}
              className="h-6 w-6 cursor-pointer rounded border bg-background p-0.5"
            />
            <input
              type="text"
              aria-label="Pill text color hex"
              placeholder="Auto"
              spellCheck={false}
              value={content.badgeColor ?? ""}
              onChange={(e) => {
                const next = e.target.value.trim();
                update({
                  ...content,
                  badgeColor: !next ? undefined : next,
                });
              }}
              className="w-20 rounded border bg-background px-2 py-1 font-mono text-[11px]"
            />
            {content.badgeColor && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => update({ ...content, badgeColor: undefined })}
              >
                Auto
              </Button>
            )}
          </div>
        )}
      </div>;
    })}
    {pattern.requiredSlots.includes("items") && <div className="space-y-2"><p className="text-xs">Points: {items.length} / {pattern.contentLimits.maxItems}</p>
      {items.map((item,index) => <div key={index} className="rounded border p-2 space-y-2">
        <label className="block text-xs">Point {index+1} title<input className="block w-full rounded border p-2 bg-background" value={item.title} onChange={e => update({ ...content, items: items.map((v,i) => i === index ? { ...v, title: e.target.value } : v) })}/></label>
        <label className="block text-xs">Point {index+1} description<textarea className="block w-full rounded border p-2 bg-background" value={item.body} onChange={e => update({ ...content, items: items.map((v,i) => i === index ? { ...v, body: e.target.value } : v) })}/></label>
        <Button type="button" variant="outline" size="sm" onClick={() => update({ ...content, items: items.filter((_,i) => i !== index) })}>Remove point {index+1}</Button>
      </div>)}
      <Button type="button" variant="outline" size="sm" disabled={items.length >= pattern.contentLimits.maxItems} onClick={() => update({ ...content, items: [...items, { title: "", body: "" }] })}>Add point</Button>
    </div>}
    {patternContentWarnings(slide).map(message => <p key={message} role="status" className="text-xs text-amber-800">{message}</p>)}
  </fieldset>;
}
