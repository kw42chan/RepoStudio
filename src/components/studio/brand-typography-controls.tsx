"use client";
import { CAROUSEL_FONTS, CAROUSEL_SKINS, normalizeBrandDesign, resolveFont, type BrandDesignSettingsV1, type CarouselSkinId } from "@/lib/carousel-fonts";

export function BrandTypographyControls({ value, onChange }: { value?: BrandDesignSettingsV1; onChange: (value: BrandDesignSettingsV1) => void }) {
  const design = normalizeBrandDesign(value);
  const activeSkin: CarouselSkinId = design.skinId ?? "editorial-spine";
  return <div className="space-y-4">
    <fieldset className="rounded-lg border p-4 space-y-3">
      <legend className="px-1 text-sm font-medium">Carousel design style</legend>
      <p className="text-xs text-muted-foreground">Choose the visual template applied to your brand&apos;s carousels across cover and body slides.</p>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {CAROUSEL_SKINS.map(skin => {
          const selected = activeSkin === skin.id;
          return (
            <button
              key={skin.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(normalizeBrandDesign({ ...design, skinId: skin.id }))}
              className={`group text-left rounded-lg border p-2.5 transition-all ${selected ? "border-primary ring-2 ring-primary/30 bg-muted/40" : "hover:bg-muted/30"}`}
            >
              <div
                className="relative mb-2 h-16 w-full overflow-hidden rounded border"
                style={{ background: skin.bg, color: skin.ink }}
              >
                {skin.id === "editorial-spine" && (
                  <>
                    <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 8, background: skin.accent }} />
                    <div style={{ position: "absolute", right: 8, top: 8, width: 10, height: 22, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, background: skin.accent }} />
                    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: skin.accent }} />
                    <div style={{ position: "absolute", left: 8, bottom: 10, width: "58%", height: 10, borderRadius: 2, background: skin.accent }} />
                    <div style={{ position: "absolute", left: 8, bottom: 24, width: "42%", height: 6, borderRadius: 2, background: skin.ink, opacity: 0.9 }} />
                  </>
                )}
                {skin.id === "warm-field-guide" && (
                  <div className="flex h-full flex-col justify-between p-2">
                    <div className="h-2 w-1/2 rounded-xs" style={{ background: skin.ink, opacity: 0.85 }} />
                    <div className="h-6 w-full rounded-xs" style={{ background: "rgba(156,101,38,0.18)", borderLeft: `3px solid ${skin.accent}` }} />
                  </div>
                )}
                {skin.id === "swiss-minimal" && (
                  <div className="flex h-full flex-col justify-between p-2">
                    <div className="flex items-center justify-between border-b pb-1" style={{ borderColor: "rgba(0,0,0,0.2)" }}>
                      <div className="h-1.5 w-8" style={{ background: skin.ink }} />
                      <div className="h-1.5 w-4" style={{ background: skin.accent }} />
                    </div>
                    <div className="h-5 w-full border-t pt-1" style={{ borderColor: "rgba(0,0,0,0.2)" }}>
                      <div className="h-2 w-2/3" style={{ background: skin.ink }} />
                    </div>
                  </div>
                )}
                {skin.id === "midnight-signal" && (
                  <div
                    className="flex h-full flex-col justify-between p-2"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 42%, rgba(201,107,84,0.22) 0%, transparent 68%), #161210",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-1 w-8 rounded-full" style={{ background: "rgba(255,255,255,0.4)" }} />
                      <div className="h-2.5 w-6 rounded-full border" style={{ borderColor: "rgba(255,255,255,0.28)" }} />
                    </div>
                    <div className="space-y-1">
                      <div className="border-t pt-1 flex items-center gap-1" style={{ borderColor: "rgba(255,255,255,0.12)" }}>
                        <div className="h-1.5 w-2 rounded-xs" style={{ background: skin.accent }} />
                        <div className="h-1.5 w-10 rounded-xs" style={{ background: skin.ink }} />
                      </div>
                      <div className="border-t pt-1 flex items-center gap-1" style={{ borderColor: "rgba(255,255,255,0.12)" }}>
                        <div className="h-1.5 w-2 rounded-xs" style={{ background: skin.accent }} />
                        <div className="h-1.5 w-8 rounded-xs" style={{ background: skin.ink, opacity: 0.75 }} />
                      </div>
                    </div>
                  </div>
                )}
                {skin.id === "soft-editorial" && (
                  <div className="flex h-full items-center justify-center p-2">
                    <div className="h-full w-full rounded-sm border p-1.5 flex flex-col justify-between" style={{ borderColor: "rgba(30,28,26,0.22)", background: "#FFFFFF" }}>
                      <div className="h-1.5 w-1/2" style={{ background: skin.accent }} />
                      <div className="h-2.5 w-3/4" style={{ background: skin.ink, opacity: 0.8 }} />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold">{skin.name}</span>
                {selected && <span className="text-[10px] font-medium text-primary">Selected</span>}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{skin.tagline}</p>
            </button>
          );
        })}
      </div>
    </fieldset>
    <fieldset className="rounded-lg border p-4 space-y-3">
      <legend className="px-1 text-sm font-medium">Carousel typography</legend>
      {(["heading", "body"] as const).map(role => {
        const current = design[role];
        const patch = (next: Partial<typeof current>) => {
          const candidate = { ...current, ...next };
          candidate.weight = Math.min(candidate.weight, Math.max(...resolveFont(candidate.fontId).weights)) as typeof candidate.weight;
          onChange(normalizeBrandDesign({ ...design, [role]: candidate }));
        };
        return <div key={role} className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs space-y-1">{role === "heading" ? "Heading font" : "Body font"}
            <select className="block w-full rounded border bg-background p-2" value={current.fontId} onChange={e => patch({ fontId: e.target.value as typeof current.fontId })}>
              {CAROUSEL_FONTS.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}
            </select>
          </label>
          <label className="text-xs space-y-1">Weight
            <select className="block w-full rounded border bg-background p-2" value={current.weight} onChange={e => patch({ weight: Number(e.target.value) as typeof current.weight })}>
              {(role === "heading" ? [500,600,700,800] : [400,500,600]).filter(w => resolveFont(current.fontId).weights.includes(w)).map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </label>
          <label className="text-xs space-y-1">Size ({Math.round(current.sizeScale * 100)}%)
            <input className="block w-full" type="range" min={role === "heading" ? .85 : .9} max={role === "heading" ? 1.2 : 1.15} step="0.05" value={current.sizeScale} onChange={e => patch({ sizeScale: Number(e.target.value) })}/>
          </label>
        </div>;
      })}
      <p style={{ fontFamily: resolveFont(design.heading.fontId).css, fontWeight: design.heading.weight, fontSize: 24 * design.heading.sizeScale }}>Make your ideas clear / 讓想法更清晰</p>
      <p style={{ fontFamily: resolveFont(design.body.fontId).css, fontWeight: design.body.weight, fontSize: 16 * design.body.sizeScale }}>A consistent voice, on every slide. 每一頁都有一致的品牌風格。</p>
    </fieldset>
  </div>;
}
