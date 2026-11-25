"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  applyGraphicsStyleToSlide,
  getGraphicsStyle,
  listGraphicsStylesForPlatform,
  resetSlideGraphicsStyle,
  type GraphicsStyle,
} from "@/lib/carousel-templates";
import type {
  CarouselContent,
  CarouselSlide,
  SlideImageAsset,
  UserLayoutPack,
} from "@/lib/types";

interface GraphicsStylePickerProps {
  platform: CarouselContent["platform"];
  slide: CarouselSlide;
  slideIndex: number;
  totalSlides: number;
  layoutPackId?: string;
  userPacks?: UserLayoutPack[];
  assets?: SlideImageAsset[];
  onApply: (next: CarouselSlide) => void;
  onReset?: () => void;
}

function slideVisualFingerprint(slide: CarouselSlide): string {
  return JSON.stringify({
    role: slide.role,
    templateId: slide.templateId ?? null,
    layout: slide.layout ?? null,
    surface: slide.surface ?? { kind: "inherit" },
    accentOverride: slide.accentOverride ?? null,
    patternContent: slide.patternContent ?? null,
    selectionReason: slide.selectionReason ?? null,
    media: slide.media ?? null,
    gridCells: slide.gridCells ?? null,
    listItems: slide.listItems ?? null,
    metricCells: slide.metricCells ?? null,
    cheatsheetRows: slide.cheatsheetRows ?? null,
  });
}

function stylesForSlide(
  platform: CarouselContent["platform"],
  templateId: string | undefined
): GraphicsStyle[] {
  const listed = listGraphicsStylesForPlatform(platform);
  if (!templateId || listed.some((style) => style.templateId === templateId)) {
    return listed;
  }
  const current = getGraphicsStyle(templateId);
  return current ? [current, ...listed] : listed;
}

export function GraphicsStylePicker({
  platform,
  slide,
  slideIndex,
  totalSlides,
  layoutPackId,
  userPacks,
  assets,
  onApply,
  onReset,
}: GraphicsStylePickerProps) {
  const triggerId = useId();
  const scopeKey = `${slide.id}:${layoutPackId ?? ""}`;
  const [resetNotice, setResetNotice] = useState<{
    scopeKey: string;
    message: string;
  } | null>(null);
  const resetStatus =
    resetNotice?.scopeKey === scopeKey ? resetNotice.message : null;

  const styles = stylesForSlide(platform, slide.templateId);
  const current =
    styles.find((style) => style.templateId === slide.templateId) ??
    (slide.templateId ? getGraphicsStyle(slide.templateId) : undefined);
  const groups: Array<{ id: string; label: string; styles: GraphicsStyle[] }> =
    [];
  for (const style of styles) {
    const group = groups.find((entry) => entry.id === style.groupId);
    if (group) {
      group.styles.push(style);
    } else {
      groups.push({
        id: style.groupId,
        label: style.groupLabel,
        styles: [style],
      });
    }
  }

  function handleReset() {
    const next = resetSlideGraphicsStyle(slide, {
      platform,
      totalSlides,
      slideIndex,
      layoutPackId,
      userPacks,
      assets,
    });
    const changed =
      slideVisualFingerprint(slide) !== slideVisualFingerprint(next);
    const label =
      (next.templateId && getGraphicsStyle(next.templateId)?.pickerLabel) ||
      next.templateId ||
      "Pack default";
    onApply(next);
    onReset?.();
    setResetNotice({
      scopeKey,
      message: changed
        ? `Reset slide to pack default (${label}).`
        : `Already using pack default (${label}, Inherit surface).`,
    });
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label htmlFor={triggerId} className="text-xs">Graphics style</Label>
        <Select
          items={styles.map((style) => ({
            value: style.templateId,
            label: style.pickerLabel,
          }))}
          value={slide.templateId ?? null}
          onValueChange={(value) => {
            if (typeof value !== "string" || value === slide.templateId) return;
            setResetNotice(null);
            onApply(applyGraphicsStyleToSlide(slide, value));
          }}
        >
          <SelectTrigger id={triggerId} className="h-9 w-full">
            <SelectValue placeholder="Choose a graphics style" />
          </SelectTrigger>
          <SelectContent align="start" className="max-h-80">
            {groups.map((group) => (
              <SelectGroup key={group.id}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.styles.map((style) => (
                  <SelectItem key={style.templateId} value={style.templateId}>
                    {style.pickerLabel}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      {current && (
        <div className="flex gap-2 rounded-md border bg-muted/30 p-2">
          {current.thumbnailPath ? (
            <img
              src={current.thumbnailPath}
              alt=""
              className="h-14 w-11 shrink-0 rounded-sm border object-cover"
            />
          ) : (
            <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-sm border bg-background text-[10px] text-muted-foreground">
              Aa
            </div>
          )}
          <p className="text-xs leading-snug text-muted-foreground">
            {current.description}
          </p>
        </div>
      )}

      {layoutPackId ? (
        <div className="space-y-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
          >
            Reset slide to pack default
          </Button>
          {resetStatus ? (
            <p role="status" className="text-xs text-muted-foreground">
              {resetStatus}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
