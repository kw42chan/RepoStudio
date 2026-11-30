"use client";

import { useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { resolveSlideMedia } from "@/lib/carousel-slide-media";
import type {
  CarouselSlide,
  SlideImageAsset,
  SlideMediaPlacement,
} from "@/lib/types";
import { Button } from "@/components/ui/button";

export function SlideMediaControls({
  slide,
  assets,
  onChange,
  onAsset,
  onRemoveAsset,
}: {
  slide: CarouselSlide;
  assets: SlideImageAsset[];
  onChange: (slide: CarouselSlide) => void;
  onAsset: (asset: SlideImageAsset) => void;
  onRemoveAsset?: (assetId: string, slotId: string) => void | Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [dragSlot, setDragSlot] = useState<string | null>(null);
  const [error, setError] = useState("");
  const slots = resolveSlideMedia(slide, assets);
  if (!slots.length) return null;

  const patch = (slotId: string, change: Partial<SlideMediaPlacement>) => {
    const current = slide.media?.find((m) => m.slotId === slotId);
    const placement = {
      slotId,
      assetId: "",
      focalPoint: { x: 0.5, y: 0.5 },
      zoom: 1,
      ...current,
      ...change,
    };
    onChange({
      ...slide,
      media: [...(slide.media ?? []).filter((m) => m.slotId !== slotId), placement],
    });
  };

  async function upload(slotId: string, file?: File) {
    if (!file) return;
    setBusy(slotId);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/image-assets", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Upload failed.");
      onAsset(data.asset);
      patch(slotId, {
        assetId: data.asset.id,
        focalPoint: { x: 0.5, y: 0.5 },
        zoom: 1,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <fieldset className="rounded-md border p-3 space-y-4">
      <legend className="px-1 text-sm font-medium">Slide images</legend>
      <p className="text-xs text-muted-foreground">
        PNG, JPEG or WebP up to 10 MB. Removing an image deletes it from your
        library unless another slide or saved draft uses it.
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {slots.map(({ slot, asset, focalPoint, zoom }) => {
        const isDragging = dragSlot === slot.id;
        const isUploading = busy === slot.id;
        return (
          <div
            key={slot.id}
            data-media-slot-control={slot.id}
            className="space-y-3 rounded-md border bg-muted/15 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium capitalize">
                {slot.id.replaceAll("-", " ")}{" "}
                <span className="text-muted-foreground font-normal">
                  {slot.required ? "(required)" : "(optional)"}
                </span>
              </p>
              {asset && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    const removedId = asset.id;
                    onChange({
                      ...slide,
                      media: slide.media?.filter((m) => m.slotId !== slot.id),
                    });
                    void onRemoveAsset?.(removedId, slot.id);
                  }}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Remove image from {slot.id}
                </Button>
              )}
            </div>

            {asset ? (
              <div className="flex items-center gap-3 rounded-md border bg-background p-2">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded border bg-muted">
                  <img
                    src={asset.url}
                    alt={
                      slide.media?.find((m) => m.slotId === slot.id)?.altText ||
                      asset.fileName
                    }
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: `${Math.round(focalPoint.x * 100)}% ${Math.round(focalPoint.y * 100)}%`,
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-xs font-medium">{asset.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {asset.width} × {asset.height} px
                  </p>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragSlot(slot.id);
                    }}
                    onDragLeave={() =>
                      setDragSlot((curr) => (curr === slot.id ? null : curr))
                    }
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragSlot(null);
                      void upload(slot.id, e.dataTransfer.files?.[0]);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isDragging
                        ? "border-primary bg-primary/10 text-primary"
                        : "bg-muted/40 hover:bg-muted"
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isUploading ? "Uploading…" : "Replace image"}</span>
                    <input
                      aria-label={`Upload ${slot.id}`}
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={busy !== null}
                      onChange={(e) => {
                        void upload(slot.id, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragSlot(slot.id);
                }}
                onDragLeave={() =>
                  setDragSlot((curr) => (curr === slot.id ? null : curr))
                }
                onDrop={(e) => {
                  e.preventDefault();
                  setDragSlot(null);
                  void upload(slot.id, e.dataTransfer.files?.[0]);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed px-3 py-4 text-center transition-colors ${
                  isDragging
                    ? "border-primary bg-primary/10"
                    : "border-muted-foreground/30 bg-background hover:border-primary/60 hover:bg-muted/30"
                }`}
              >
                <ImagePlus className="h-5 w-5 text-muted-foreground" />
                <span className="text-xs font-medium">
                  {isUploading
                    ? "Uploading image…"
                    : "Click to upload or drop an image"}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  PNG, JPEG, or WebP · max 10 MB
                </span>
                <input
                  aria-label={`Upload ${slot.id}`}
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy !== null}
                  onChange={(e) => {
                    void upload(slot.id, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            )}

            {isUploading && (
              <p role="status" className="text-xs text-muted-foreground">
                Uploading image…
              </p>
            )}

            <div className="space-y-2">
              <label className="block text-xs">
                Use saved image for {slot.id}
                <select
                  aria-label={`Use saved image for ${slot.id}`}
                  className="mt-1 block w-full rounded border bg-background p-2 text-xs"
                  value={asset?.id ?? ""}
                  onChange={(e) =>
                    patch(slot.id, {
                      assetId: e.target.value,
                      focalPoint: { x: 0.5, y: 0.5 },
                      zoom: 1,
                    })
                  }
                >
                  <option value="">No image</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fileName}
                    </option>
                  ))}
                </select>
              </label>

              {assets.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {assets.slice(0, 8).map((a) => {
                    const active = a.id === asset?.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        title={a.fileName}
                        onClick={() =>
                          patch(slot.id, {
                            assetId: a.id,
                            focalPoint: { x: 0.5, y: 0.5 },
                            zoom: 1,
                          })
                        }
                        className={`h-10 w-10 overflow-hidden rounded border transition ${
                          active
                            ? "ring-2 ring-primary border-primary"
                            : "opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={a.url}
                          alt={a.fileName}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {asset && (
              <div className="space-y-2 pt-1">
                <label className="block text-xs">
                  Horizontal focus for {slot.id}
                  <input
                    className="block w-full"
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={focalPoint.x}
                    onChange={(e) =>
                      patch(slot.id, {
                        focalPoint: { ...focalPoint, x: Number(e.target.value) },
                      })
                    }
                  />
                </label>
                <label className="block text-xs">
                  Vertical focus for {slot.id}
                  <input
                    className="block w-full"
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={focalPoint.y}
                    onChange={(e) =>
                      patch(slot.id, {
                        focalPoint: { ...focalPoint, y: Number(e.target.value) },
                      })
                    }
                  />
                </label>
                <label className="block text-xs">
                  Zoom for {slot.id}
                  <input
                    className="block w-full"
                    type="range"
                    min="1"
                    max="3"
                    step=".05"
                    value={zoom}
                    onChange={(e) =>
                      patch(slot.id, { zoom: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-xs">
                  Image description for {slot.id}
                  <input
                    className="mt-1 block w-full rounded border bg-background p-2 text-xs"
                    value={
                      slide.media?.find((m) => m.slotId === slot.id)?.altText ??
                      ""
                    }
                    onChange={(e) =>
                      patch(slot.id, { altText: e.target.value })
                    }
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
