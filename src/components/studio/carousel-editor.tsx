"use client";

import Link from "next/link";
import { applyDeckCommand, activeSlideIndex, MIN_SLIDES, MAX_SLIDES, type DeckCommand } from "@/lib/carousel-deck-operations";
import { useRef, useState, useEffect } from "react";
import {
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  AspectRatio,
  CarouselContent,
  CarouselSlide,
  SlideImageAsset,
  UserLayoutPack,
  VisualTemplate,
  WritingStyleConfig,
} from "@/lib/types";
import { exportSlidesAsPdf, exportSlidesAsPng } from "@/lib/export-carousel";
import { CarouselPreview } from "./carousel-preview";
import { GraphicsStylePicker } from "./graphics-style-picker";
import {
  SLIDE_SURFACE_PRESETS,
  surfacePatchForPreset,
  type SlideSurfacePresetId,
} from "@/lib/carousel-slide-theme";
import { CAROUSEL_SKINS, normalizeBrandDesign, type CarouselSkinId } from "@/lib/carousel-fonts";
import { SlideSurfaceControls } from "./slide-surface-controls";
import { SaveLayoutPack } from "./save-layout-pack";
import { WritingStyleControls } from "./writing-style-controls";
import { SlideMediaControls } from "./slide-media-controls";
import { mediaWarnings } from "@/lib/carousel-slide-media";
import { toolGridCells } from "@/lib/carousel-slide-slots";
import { patternContentWarnings } from "@/lib/carousel-pattern-registry";
import { applyPattern } from "@/lib/carousel-pattern-registry";
import { compatibleFitAlternatives, cjkCopyWarnings, type SlideFitReport } from "@/lib/carousel-content-fit";
import { PatternContentControls } from "./pattern-content-controls";

interface CarouselEditorProps {
  initialImageAssets?: SlideImageAsset[];
  carousel: CarouselContent;
  templates: VisualTemplate[];
  primaryColor: string;
  secondaryColor: string;
  onChange: (next: CarouselContent) => void;
  onRegenerateStyle: (style: WritingStyleConfig) => void;
  regenerating?: boolean;
  onOpenTemplateImporter: () => void;
  onSaveAsNewTemplate?: (template: VisualTemplate) => Promise<void>;
  onDeleteTemplate?: (id: string) => Promise<void>;
  onOpenSchedule: (text: string) => void;
  userLayoutPacks?: UserLayoutPack[];
  onLayoutPackSaved?: (pack: UserLayoutPack) => void;
  /** Step 2 selection. Reset uses this pack, not only the id stamped at generate time. */
  layoutPackId?: string;
}

export function CarouselEditor({
  initialImageAssets = [],
  carousel,
  templates,
  primaryColor,
  secondaryColor,
  onChange,
  onRegenerateStyle,
  regenerating,
  onOpenTemplateImporter,
  onDeleteTemplate,
  onOpenSchedule,
  userLayoutPacks,
  onLayoutPackSaved,
  layoutPackId,
}: CarouselEditorProps) {
  const [assets, setAssets] = useState<SlideImageAsset[]>(initialImageAssets);
  const [fitReports,setFitReports] = useState<SlideFitReport[]>([]);
  const [exportError, setExportError] = useState("");
  useEffect(() => { let cancelled = false; fetch("/api/image-assets").then(r => r.ok ? r.json() : null).then(data => { if (data && !cancelled) setAssets(current => [...new Map([...current, ...data.assets].map(a => [a.id,a])).values()]); }).catch(() => undefined); return () => { cancelled = true; }; }, []);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState<string | null>(null);
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);

  async function removeUnusedAsset(
    assetId: string,
    skip: { slideId: string; slotId?: string }
  ) {
    const stillUsedElsewhere = carousel.slides.some(
      (s) =>
        ((s.id !== skip.slideId || skip.slotId !== undefined) &&
          s.surface?.kind === "photo" &&
          s.surface.assetId === assetId) ||
        s.media?.some(
          (m) =>
            m.assetId === assetId &&
            !(s.id === skip.slideId && m.slotId === skip.slotId)
        )
    );
    if (stillUsedElsewhere) return;
    const asset = assets.find((a) => a.id === assetId);
    if (!asset || !asset.url.startsWith("/api/image-assets/")) return;
    const response = await fetch(`/api/image-assets/${assetId}`, {
      method: "DELETE",
    }).catch(() => null);
    if (response?.ok) {
      setAssets((current) => current.filter((a) => a.id !== assetId));
    }
  }

  const effectivePrimary = carousel.primaryColor || primaryColor;
  const effectiveSecondary = carousel.secondaryColor || secondaryColor;
  const effectiveTextColor = carousel.textColor || "";
  const [primaryDraft, setPrimaryDraft] = useState(effectivePrimary);
  const [secondaryDraft, setSecondaryDraft] = useState(effectiveSecondary);
  const [textColorDraft, setTextColorDraft] = useState(effectiveTextColor);
  useEffect(() => {
    setPrimaryDraft(effectivePrimary);
  }, [effectivePrimary]);
  useEffect(() => {
    setSecondaryDraft(effectiveSecondary);
  }, [effectiveSecondary]);
  useEffect(() => {
    setTextColorDraft(effectiveTextColor);
  }, [effectiveTextColor]);

  const importedTemplates = templates.filter((t) => !t.isBuiltIn);
  const activeTemplate =
    templates.find((t) => t.id === carousel.visualTemplateId) || templates[0];
  const deckGradient = carousel.slides.find(
    (slide) => slide.surface?.kind === "gradient"
  )?.surface as Extract<CarouselSlide["surface"], { kind: "gradient" }> | undefined;

  function applyDeckGradient(
    startColor: string,
    endColor: string,
    angle: number
  ) {
    const nextSurface = {
      kind: "gradient" as const,
      angle,
      stops: [
        { color: startColor, at: 0 },
        { color: endColor, at: 100 },
      ],
    };
    onChange({
      ...carousel,
      slides: carousel.slides.map((slide) => ({
        ...slide,
        surface: slide.surface?.kind === "photo" ? slide.surface : nextSurface,
      })),
    });
  }

  const activeSlide =
    carousel.slides[activeSlideIdx] || carousel.slides[0];

  function updateSlide(id: string, patch: Partial<CarouselSlide>) {
    setExportError("");
    onChange({
      ...carousel,
      slides: carousel.slides.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    });
  }

  function runDeckCommand(command: DeckCommand, focusId?: string) {
    const next = applyDeckCommand(carousel, command);
    onChange(next);
    setActiveSlideIdx(activeSlideIndex(carousel, next, focusId ?? activeSlide.id));
  }

  function addSlide() {
    const id = crypto.randomUUID();
    const afterId = activeSlideIdx === carousel.slides.length - 1 && activeSlide.role === "cta" ? carousel.slides[Math.max(0, activeSlideIdx - 1)].id : activeSlide.id;
    runDeckCommand({ type: "add", afterId, slide: {
      id, slideNumber: 1, role: "body", headline: "New takeaway",
      body: "Add concise supporting copy here.", visualDirection: "Clean single-column layout",
      templateId: carousel.platform === "instagram" && (!carousel.layoutPackId || carousel.layoutPackId === "default") ? "hook-scroll-cover" : "body-narrative-default",
    } }, id);
  }

  function removeSlide(id: string) { runDeckCommand({ type: "delete", id }); }

  async function handleExport(type: "png" | "pdf") {
    const problems = carousel.slides.flatMap(s => [...patternContentWarnings(s), ...mediaWarnings(s, assets)]);
    if (problems.length) { setExportError(problems[0]); return; }
    setExportError("");
    const els = exportRefs.current
      .slice(0, carousel.slides.length)
      .filter((el): el is HTMLDivElement => Boolean(el));
    if (els.length === 0) return;

    setExporting(type);
    try {
      const slug = `${carousel.platform}-carousel`;
      if (type === "png") {
        await exportSlidesAsPng(els, slug, carousel.aspectRatio);
      } else {
        await exportSlidesAsPdf(els, slug, carousel.aspectRatio);
      }
    } catch (e) { setExportError(e instanceof Error ? e.message : "Could not export slides."); } finally {
      setExporting(null);
    }
  }

  const fullCaption =
    `${carousel.caption}\n\n${carousel.hashtags.join(" ")}`.trim();

  return (
    <div className="space-y-4">
      <WritingStyleControls
        value={carousel.writingStyle}
        onChange={(writingStyle) => onChange({ ...carousel, writingStyle })}
        onRegenerate={() => onRegenerateStyle(carousel.writingStyle)}
        regenerating={regenerating}
      />

      {/* Visual Style, Template Import & Export Bar */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[190px] space-y-1">
              <Label className="text-xs">Design Style (all slides)</Label>
              {(() => {
                const selectedSkin =
                  CAROUSEL_SKINS.find((skin) => skin.id === carousel.design?.skinId) ??
                  CAROUSEL_SKINS[0];
                return (
                  <Select
                    value={selectedSkin.id}
                    onValueChange={(v) => {
                      if (!v) return;
                      const nextDesign = normalizeBrandDesign({
                        ...normalizeBrandDesign(carousel.design),
                        skinId: v as CarouselSkinId,
                      });
                      onChange({
                        ...carousel,
                        design: nextDesign,
                        secondaryColor: undefined,
                        slides: carousel.slides.map((slide) => ({
                          ...slide,
                          surface:
                            slide.surface?.kind === "photo"
                              ? slide.surface
                              : { kind: "inherit" },
                          accentOverride: undefined,
                        })),
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue>{selectedSkin.name}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {CAROUSEL_SKINS.map((skin) => (
                        <SelectItem key={skin.id} value={skin.id}>
                          {skin.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              })()}
            </div>

            <div className="w-[155px] space-y-1">
              <Label className="text-xs">Aspect Ratio</Label>
              <Select
                value={carousel.aspectRatio}
                onValueChange={(v) =>
                  onChange({ ...carousel, aspectRatio: v as AspectRatio })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="4:5">1080 × 1350 (4:5)</SelectItem>
                  <SelectItem value="1:1">1080 × 1080 (1:1)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs" htmlFor="carousel-primary-color">
                Accent (Primary)
              </Label>
              <div className="flex h-9 items-center gap-1.5 rounded-md border bg-background px-1.5">
                <input
                  type="color"
                  aria-label="Accent color picker"
                  value={/^#[0-9a-fA-F]{6}$/.test(effectivePrimary) ? effectivePrimary : "#111111"}
                  onChange={(e) => {
                    setPrimaryDraft(e.target.value);
                    onChange({ ...carousel, primaryColor: e.target.value });
                  }}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  id="carousel-primary-color"
                  type="text"
                  aria-label="Accent color hex"
                  spellCheck={false}
                  value={primaryDraft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPrimaryDraft(next);
                    if (/^#[0-9a-fA-F]{6}$/.test(next.trim())) {
                      onChange({ ...carousel, primaryColor: next.trim() });
                    }
                  }}
                  className="w-[74px] bg-transparent font-mono text-xs outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs" htmlFor="carousel-secondary-color">
                Background (Secondary)
              </Label>
              <div className="flex h-9 items-center gap-1.5 rounded-md border bg-background px-1.5">
                <input
                  type="color"
                  aria-label="Background color picker"
                  value={/^#[0-9a-fA-F]{6}$/.test(effectiveSecondary) ? effectiveSecondary : "#121316"}
                  onChange={(e) => {
                    setSecondaryDraft(e.target.value);
                    onChange({
                      ...carousel,
                      secondaryColor: e.target.value,
                      slides: carousel.slides.map((slide) => ({
                        ...slide,
                        surface:
                          slide.surface?.kind === "photo"
                            ? slide.surface
                            : { kind: "inherit" },
                      })),
                    });
                  }}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  id="carousel-secondary-color"
                  type="text"
                  aria-label="Background color hex"
                  spellCheck={false}
                  value={secondaryDraft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSecondaryDraft(next);
                    if (/^#[0-9a-fA-F]{6}$/.test(next.trim())) {
                      onChange({
                        ...carousel,
                        secondaryColor: next.trim(),
                        slides: carousel.slides.map((slide) => ({
                          ...slide,
                          surface:
                            slide.surface?.kind === "photo"
                              ? slide.surface
                              : { kind: "inherit" },
                        })),
                      });
                    }
                  }}
                  className="w-[74px] bg-transparent font-mono text-xs outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs" htmlFor="carousel-text-color">
                Font Color
              </Label>
              <div className="flex h-9 items-center gap-1.5 rounded-md border bg-background px-1.5">
                <input
                  type="color"
                  aria-label="Font color picker"
                  value={/^#[0-9a-fA-F]{6}$/.test(effectiveTextColor) ? effectiveTextColor : "#ffffff"}
                  onChange={(e) => {
                    setTextColorDraft(e.target.value);
                    onChange({ ...carousel, textColor: e.target.value });
                  }}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  id="carousel-text-color"
                  type="text"
                  aria-label="Font color hex"
                  placeholder="Auto"
                  spellCheck={false}
                  value={textColorDraft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTextColorDraft(next);
                    if (!next.trim()) {
                      onChange({ ...carousel, textColor: undefined });
                    } else if (/^#[0-9a-fA-F]{6}$/.test(next.trim())) {
                      onChange({ ...carousel, textColor: next.trim() });
                    }
                  }}
                  className="w-[64px] bg-transparent font-mono text-xs outline-none"
                />
                {effectiveTextColor && (
                  <button
                    type="button"
                    aria-label="Reset font color to auto"
                    onClick={() => {
                      setTextColorDraft("");
                      onChange({ ...carousel, textColor: undefined });
                    }}
                    className="text-[10px] text-muted-foreground hover:text-foreground"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            <div className="min-w-[140px] flex-1 space-y-1">
              <Label className="text-xs">Brand Handle</Label>
              <Input
                value={carousel.brandHandle}
                onChange={(e) =>
                  onChange({ ...carousel, brandHandle: e.target.value })
                }
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenTemplateImporter}
              className="gap-1.5"
            >
              <ImagePlus className="h-4 w-4" />
              Import / Upload Template
            </Button>
          </div>

          <div className="space-y-2 rounded-md border bg-muted/20 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Background style (all slides):
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    onChange({
                      ...carousel,
                      primaryColor: undefined,
                      secondaryColor: undefined,
                      textColor: undefined,
                      visualTemplateId: "minimal-light",
                      slides: carousel.slides.map((slide) => ({
                        ...slide,
                        surface:
                          slide.surface?.kind === "photo"
                            ? slide.surface
                            : { kind: "inherit" },
                        accentOverride: undefined,
                      })),
                    })
                  }
                >
                  Brand default
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    onChange({
                      ...carousel,
                      secondaryColor: effectiveSecondary,
                      slides: carousel.slides.map((slide) => ({
                        ...slide,
                        surface:
                          slide.surface?.kind === "photo"
                            ? slide.surface
                            : { kind: "inherit" },
                        accentOverride: undefined,
                      })),
                    })
                  }
                >
                  Solid background
                </Button>
                {activeTemplate &&
                  SLIDE_SURFACE_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      variant={
                        preset.id === "brand-gradient" && deckGradient
                          ? "secondary"
                          : "outline"
                      }
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => {
                        if (preset.id === "brand-gradient") {
                          const start = /^#[0-9a-fA-F]{6}$/.test(effectivePrimary)
                            ? effectivePrimary
                            : "#1e293b";
                          const end = /^#[0-9a-fA-F]{6}$/.test(effectiveSecondary)
                            ? effectiveSecondary
                            : "#0f766e";
                          applyDeckGradient(start, end, deckGradient?.angle ?? 165);
                          return;
                        }
                        const patch = surfacePatchForPreset(
                          preset.id as SlideSurfacePresetId,
                          effectivePrimary,
                          effectiveSecondary,
                          activeTemplate
                        );
                        onChange({
                          ...carousel,
                          slides: carousel.slides.map((slide) => ({
                            ...slide,
                            surface:
                              slide.surface?.kind === "photo"
                                ? slide.surface
                                : patch.surface,
                            accentOverride: patch.accentOverride,
                          })),
                        });
                      }}
                    >
                      {preset.label}
                    </Button>
                  ))}
              </div>
              <span className="text-xs text-muted-foreground">
                Defaults from{" "}
                <Link href="/settings" className="underline">
                  brand guidelines
                </Link>
              </span>
            </div>

            {deckGradient && (
              <div className="flex flex-wrap items-center gap-3 border-t pt-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Gradient colors:
                </span>
                <label className="flex items-center gap-1.5 text-xs">
                  <span>Start</span>
                  <input
                    type="color"
                    aria-label="Gradient start color"
                    value={deckGradient.stops[0]?.color ?? "#1e293b"}
                    onChange={(e) =>
                      applyDeckGradient(
                        e.target.value,
                        deckGradient.stops[deckGradient.stops.length - 1]?.color ?? "#0f766e",
                        deckGradient.angle ?? 165
                      )
                    }
                    className="h-6 w-6 cursor-pointer rounded border bg-background p-0.5"
                  />
                  <span className="font-mono text-[11px]">
                    {deckGradient.stops[0]?.color ?? "#1e293b"}
                  </span>
                </label>
                <label className="flex items-center gap-1.5 text-xs">
                  <span>End</span>
                  <input
                    type="color"
                    aria-label="Gradient end color"
                    value={
                      deckGradient.stops[deckGradient.stops.length - 1]?.color ??
                      "#0f766e"
                    }
                    onChange={(e) =>
                      applyDeckGradient(
                        deckGradient.stops[0]?.color ?? "#1e293b",
                        e.target.value,
                        deckGradient.angle ?? 165
                      )
                    }
                    className="h-6 w-6 cursor-pointer rounded border bg-background p-0.5"
                  />
                  <span className="font-mono text-[11px]">
                    {deckGradient.stops[deckGradient.stops.length - 1]?.color ?? "#0f766e"}
                  </span>
                </label>
                <label className="flex items-center gap-1.5 text-xs">
                  <span>Angle ({deckGradient.angle ?? 165}°)</span>
                  <input
                    type="range"
                    aria-label="Gradient angle"
                    min={0}
                    max={360}
                    step={15}
                    value={deckGradient.angle ?? 165}
                    onChange={(e) =>
                      applyDeckGradient(
                        deckGradient.stops[0]?.color ?? "#1e293b",
                        deckGradient.stops[deckGradient.stops.length - 1]?.color ?? "#0f766e",
                        Number(e.target.value)
                      )
                    }
                    className="w-24"
                  />
                </label>
              </div>
            )}

            {importedTemplates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t pt-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Imported templates:
                </span>
                {importedTemplates.map((tpl) => {
                  const active = carousel.visualTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${
                        active
                          ? "border-primary bg-primary/10 font-medium"
                          : "bg-background"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...carousel,
                            visualTemplateId: active ? "minimal-light" : tpl.id,
                            primaryColor: undefined,
                            secondaryColor: undefined,
                            textColor: undefined,
                            slides: carousel.slides.map((slide) => ({
                              ...slide,
                              surface:
                                slide.surface?.kind === "photo"
                                  ? slide.surface
                                  : { kind: "inherit" },
                              accentOverride: undefined,
                            })),
                          })
                        }
                        className="hover:underline"
                      >
                        {tpl.name}
                      </button>
                      {onDeleteTemplate && (
                        <button
                          type="button"
                          aria-label={`Delete template ${tpl.name}`}
                          disabled={deletingTemplateId === tpl.id}
                          onClick={async () => {
                            setDeletingTemplateId(tpl.id);
                            try {
                              await onDeleteTemplate(tpl.id);
                              if (active) {
                                onChange({
                                  ...carousel,
                                  visualTemplateId: "minimal-light",
                                });
                              }
                            } finally {
                              setDeletingTemplateId(null);
                            }
                          }}
                          className="ml-1 rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {exportError && <p role="alert" className="text-sm text-destructive">{exportError}</p>}
      {/* Main Split: Slide Editor + Live 1080x1350 Preview */}
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                {carousel.platform === "linkedin"
                  ? "LinkedIn Carousel"
                  : "Instagram Carousel"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {carousel.slides.length} slides
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={carousel.slides.length >= MAX_SLIDES}
                onClick={addSlide}
                className="gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Slide
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={activeSlideIdx === 0} onClick={() => runDeckCommand({ type: "move", id: activeSlide.id, toIndex: activeSlideIdx - 1 })}>Move left</Button>
              <Button type="button" variant="outline" size="sm" disabled={activeSlideIdx >= carousel.slides.length - 1} onClick={() => runDeckCommand({ type: "move", id: activeSlide.id, toIndex: activeSlideIdx + 1 })}>Move right</Button>
              <Button type="button" variant="outline" size="sm" disabled={carousel.slides.length >= MAX_SLIDES} onClick={() => { const newId = crypto.randomUUID(); runDeckCommand({ type: "duplicate", id: activeSlide.id, newId }, newId); }}>Duplicate slide</Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(exporting)}
                onClick={() => handleExport("png")}
                className="gap-1.5"
              >
                {exporting === "png" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Export PNGs
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(exporting)}
                onClick={() => handleExport("pdf")}
                className="gap-1.5"
              >
                {exporting === "pdf" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Export PDF
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenSchedule(fullCaption)}
                className="gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                Schedule to Buffer
              </Button>
            </div>
          </div>

          <SaveLayoutPack
            carousel={carousel}
            onSaved={(pack) => onLayoutPackSaved?.(pack)}
          />
          {carousel.layoutWarnings?.length ? (
            <p className="text-xs text-amber-800 dark:text-amber-200">
              {carousel.layoutWarnings.join(" ")}
            </p>
          ) : null}

          {/* Slide selector pills */}
          <div className="flex flex-wrap gap-1.5">
            {carousel.slides.map((s, idx) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant={idx === activeSlideIdx ? "default" : "outline"}
                onClick={() => setActiveSlideIdx(idx)}
                className="h-7 px-2.5 text-xs"
              >
                {idx + 1}. {s.role.toUpperCase()}
              </Button>
            ))}
          </div>

          {activeSlide && (
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">
                  Slide {activeSlide.slideNumber} ({activeSlide.role})
                </CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => removeSlide(activeSlide.id)}
                  aria-label="Delete slide"
                  disabled={carousel.slides.length <= MIN_SLIDES}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Eyebrow Label</Label>
                    <Input
                      value={activeSlide.eyebrow || ""}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          eyebrow: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Role</Label>
                    <Select
                      items={[
                        { value: "cover", label: "Cover" },
                        { value: "body", label: "Body" },
                        { value: "cta", label: "CTA" },
                      ]}
                      value={activeSlide.role}
                      onValueChange={(v) =>
                        updateSlide(activeSlide.id, {
                          role: v as CarouselSlide["role"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cover">Cover</SelectItem>
                        <SelectItem value="body">Body</SelectItem>
                        <SelectItem value="cta">CTA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <GraphicsStylePicker
                  platform={carousel.platform}
                  slide={activeSlide}
                  slideIndex={activeSlideIdx}
                  totalSlides={carousel.slides.length}
                  layoutPackId={layoutPackId ?? carousel.layoutPackId}
                  userPacks={userLayoutPacks}
                  assets={assets}
                  onApply={(next) => {
                    setExportError("");
                    onChange({
                      ...carousel,
                      slides: carousel.slides.map((slide) =>
                        slide.id === next.id ? next : slide
                      ),
                    });
                  }}
                />

                {activeTemplate &&
                  (activeSlideIdx === 0 ||
                    activeSlide.role === "cover" ||
                    activeSlide.role === "cta") && (
                    <SlideSurfaceControls
                      slide={activeSlide}
                      assets={assets}
                      coverPhotoAssetId={
                        carousel.slides[0]?.surface?.kind === "photo"
                          ? carousel.slides[0].surface.assetId
                          : undefined
                      }
                      onAsset={(asset) =>
                        setAssets((current) => [...current, asset])
                      }
                      onRemoveAsset={(assetId) =>
                        removeUnusedAsset(assetId, { slideId: activeSlide.id })
                      }
                      onChange={(patch) => updateSlide(activeSlide.id, patch)}
                    />
                  )}

                <div className="space-y-1">
                  <SlideMediaControls
                    slide={activeSlide}
                    assets={assets}
                    onChange={(next) => updateSlide(activeSlide.id, next)}
                    onAsset={(asset) => setAssets((current) => [...current, asset])}
                    onRemoveAsset={(assetId, slotId) =>
                      removeUnusedAsset(assetId, { slideId: activeSlide.id, slotId })
                    }
                  />
                  {activeSlide.selectionReason && <p className="text-xs text-muted-foreground">{activeSlide.selectionReason}</p>}
                  <PatternContentControls slide={activeSlide} onChange={next => updateSlide(activeSlide.id, next)} />
                  {fitReports.filter(r=>r.id===activeSlide.id).flatMap(r=>[...r.errors,...r.notes]).map(message=><p key={message} role="status" className="text-xs text-amber-800">{message}</p>)}
                  {cjkCopyWarnings(`${activeSlide.headline}\n${activeSlide.body}`).map(message=><p key={message} className="text-xs text-amber-800">{message}</p>)}
                  {fitReports.some(r=>r.id===activeSlide.id&&r.errors.length>0) && compatibleFitAlternatives(activeSlide,assets).map(pattern=><Button key={pattern.id} type="button" size="sm" variant="outline" onClick={()=>updateSlide(activeSlide.id,applyPattern(activeSlide,pattern.id))}>Try {pattern.styleLabel ?? pattern.id}</Button>)}
                  <Label htmlFor={`${carousel.platform}-headline`} className="text-xs">Headline</Label>
                  <Textarea
                    id={`${carousel.platform}-headline`}
                    rows={2}
                    value={activeSlide.headline}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        headline: e.target.value,
                      })
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Press Enter for a line break · wrap phrases in **text** to highlight.
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`${carousel.platform}-body`} className="text-xs">Body Copy</Label>
                  <Textarea
                    id={`${carousel.platform}-body`}
                    rows={3}
                    value={activeSlide.body}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, { body: e.target.value })
                    }
                  />
                </div>

                {activeSlide.layout === "grid-2x3" && (
                  <fieldset className="space-y-3">
                    <legend className="text-sm font-medium">Tool grid cards</legend>
                    {toolGridCells(activeSlide).map((cell, index, cells) => {
                      const id = `${carousel.platform}-tool-card-${index + 1}`;
                      function updateCard(patch: Partial<Pick<typeof cell, "title" | "description">>) {
                        updateSlide(activeSlide.id, {
                          gridCells: cells.map((item, position) =>
                            position === index ? { ...item, ...patch } : item
                          ),
                        });
                      }
                      return (
                        <div key={id} className="grid gap-2 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label htmlFor={`${id}-name`} className="text-xs">
                              Tool {index + 1} name
                            </Label>
                            <Input
                              id={`${id}-name`}
                              value={cell.title}
                              onChange={(event) => updateCard({ title: event.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`${id}-description`} className="text-xs">
                              Tool {index + 1} description
                            </Label>
                            <Input
                              id={`${id}-description`}
                              value={cell.description}
                              onChange={(event) => updateCard({ description: event.target.value })}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </fieldset>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {carousel.platform === "linkedin"
                  ? "LinkedIn Post Copy"
                  : "Instagram Caption & Hashtags"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={4}
                value={carousel.caption}
                onChange={(e) =>
                  onChange({ ...carousel, caption: e.target.value })
                }
              />
              <Input
                placeholder="Hashtags..."
                value={carousel.hashtags.join(" ")}
                onChange={(e) =>
                  onChange({
                    ...carousel,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
              />
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col items-center">
          {activeTemplate && (
            <CarouselPreview
              onMeasured={setFitReports}
              assets={assets}
                design={carousel.design}
              slides={carousel.slides}
              activeIndex={activeSlideIdx}
              onSelectIndex={setActiveSlideIdx}
              template={activeTemplate}
              primaryColor={effectivePrimary}
              secondaryColor={effectiveSecondary}
              textColor={carousel.textColor}
              useSecondaryAsBackground={Boolean(carousel.secondaryColor)}
              brandHandle={carousel.brandHandle}
              platform={carousel.platform}
              aspectRatio={carousel.aspectRatio}
              exportRefs={exportRefs}
            />
          )}
        </div>
      </div>
    </div>
  );
}
