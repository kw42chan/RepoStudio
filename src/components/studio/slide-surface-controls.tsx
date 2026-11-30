"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CarouselSlide, SlideImageAsset, SlideSurface } from "@/lib/types";

interface SlideSurfaceControlsProps {
  slide: CarouselSlide;
  assets?: SlideImageAsset[];
  coverPhotoAssetId?: string;
  onAsset?: (asset: SlideImageAsset) => void;
  onRemoveAsset?: (assetId: string) => void | Promise<void>;
  onChange: (patch: Pick<CarouselSlide, "surface" | "accentOverride">) => void;
}

/**
 * Cover & CTA background photo + dim/light-fade scrim controls.
 * Deck-wide visual style and surface presets live in the top Visual Template bar.
 */
export function SlideSurfaceControls({
  slide,
  assets = [],
  coverPhotoAssetId,
  onAsset,
  onRemoveAsset,
  onChange,
}: SlideSurfaceControlsProps) {
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoSurface = slide.surface?.kind === "photo" ? slide.surface : undefined;
  const isCta = slide.role === "cta";

  function enablePhoto(assetId: string) {
    if (!assetId) {
      onChange({ surface: { kind: "inherit" }, accentOverride: slide.accentOverride });
      return;
    }
    onChange({
      surface: {
        kind: "photo",
        assetId,
        focalPoint: photoSurface?.focalPoint ?? { x: 0.5, y: 0.35 },
        zoom: photoSurface?.zoom ?? 1,
        dim: photoSurface?.dim ?? 0.55,
        dimStyle: photoSurface?.dimStyle ?? (isCta ? "light-fade" : "bottom-gradient"),
      },
      accentOverride: slide.accentOverride,
    });
  }

  function patchPhoto(
    next: Partial<Extract<SlideSurface, { kind: "photo" }>>
  ) {
    if (!photoSurface) return;
    onChange({
      surface: { ...photoSurface, ...next },
      accentOverride: slide.accentOverride,
    });
  }

  async function uploadPhoto(file?: File) {
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/image-assets", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Upload failed.");
      onAsset?.(data.asset);
      enablePhoto(data.asset.id);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-md border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">
          {isCta ? "CTA bookend photo (optional)" : "Cover background photo (optional)"}
        </span>
        <div className="flex items-center gap-1">
          {isCta && coverPhotoAssetId && photoSurface?.assetId !== coverPhotoAssetId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => enablePhoto(coverPhotoAssetId)}
            >
              Reuse cover photo
            </Button>
          )}
          {photoSurface && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => {
                const removedId = photoSurface.assetId;
                onChange({
                  surface: { kind: "inherit" },
                  accentOverride: slide.accentOverride,
                });
                void onRemoveAsset?.(removedId);
              }}
            >
              Remove photo
            </Button>
          )}
        </div>
      </div>

      {photoError && (
        <p role="alert" className="text-xs text-destructive">
          {photoError}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block space-y-1 text-xs">
          <span>Upload cover photo</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploadingPhoto}
            onChange={(event) => {
              void uploadPhoto(event.target.files?.[0]);
              event.target.value = "";
            }}
            className="block max-w-full text-xs"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span>Or use saved image</span>
          <select
            aria-label="Cover background saved image"
            className="block w-full rounded border bg-background p-2 text-xs"
            value={photoSurface?.assetId ?? ""}
            onChange={(event) => enablePhoto(event.target.value)}
          >
            <option value="">No background photo</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.fileName}
              </option>
            ))}
          </select>
        </label>
      </div>

      {uploadingPhoto && (
        <p role="status" className="text-xs text-muted-foreground">
          Uploading background photo…
        </p>
      )}

      {photoSurface && (
        <div className="space-y-2.5 rounded-md border bg-background/60 p-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span>Dim overlay ({Math.round((photoSurface.dim ?? 0.55) * 100)}%)</span>
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={
                    (photoSurface.dimStyle ?? (isCta ? "light-fade" : "bottom-gradient")) === "bottom-gradient"
                      ? "secondary"
                      : "ghost"
                  }
                  className="h-6 px-2 text-[11px]"
                  onClick={() => patchPhoto({ dimStyle: "bottom-gradient" })}
                >
                  Bottom gradient
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    (photoSurface.dimStyle ?? (isCta ? "light-fade" : "bottom-gradient")) === "light-fade"
                      ? "secondary"
                      : "ghost"
                  }
                  className="h-6 px-2 text-[11px]"
                  onClick={() => patchPhoto({ dimStyle: "light-fade" })}
                >
                  Light fade
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={photoSurface.dimStyle === "uniform" ? "secondary" : "ghost"}
                  className="h-6 px-2 text-[11px]"
                  onClick={() => patchPhoto({ dimStyle: "uniform" })}
                >
                  Uniform
                </Button>
              </div>
            </div>
            <input
              type="range"
              aria-label="Cover background dim"
              min={0}
              max={0.9}
              step={0.05}
              value={photoSurface.dim ?? 0.55}
              onChange={(event) => patchPhoto({ dim: Number(event.target.value) })}
              className="block w-full"
            />
            {(photoSurface.dim ?? 0.55) < 0.35 && (
              <p className="text-[11px] text-amber-700">
                Low dim may reduce text readability over bright photos.
              </p>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span>
                Vertical framing ({Math.round((photoSurface.focalPoint?.y ?? 0.35) * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={photoSurface.focalPoint?.y ?? 0.35}
                onChange={(event) =>
                  patchPhoto({
                    focalPoint: {
                      x: photoSurface.focalPoint?.x ?? 0.5,
                      y: Number(event.target.value),
                    },
                  })
                }
                className="block w-full"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span>Zoom ({(photoSurface.zoom ?? 1).toFixed(2)}×)</span>
              <input
                type="range"
                min={1}
                max={2.5}
                step={0.05}
                value={photoSurface.zoom ?? 1}
                onChange={(event) => patchPhoto({ zoom: Number(event.target.value) })}
                className="block w-full"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
