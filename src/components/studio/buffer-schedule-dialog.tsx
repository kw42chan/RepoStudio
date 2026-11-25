"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, PlugZap, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
  BufferChannel,
  BufferScheduleMode,
  ContentFormat,
  ScheduledPost,
} from "@/lib/types";

interface BufferScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  format: ContentFormat;
  defaultText: string;
  mediaUrl?: string;
  mediaFileName?: string;
  draftId?: string;
  onScheduled?: (post: ScheduledPost) => void;
}

const DELIVERY_MODE_ITEMS: Array<{ value: BufferScheduleMode; label: string }> = [
  { value: "addToQueue", label: "Add to Queue" },
  { value: "shareNow", label: "Share Now" },
  { value: "customScheduled", label: "Custom Date & Time" },
];

export function BufferScheduleDialog({
  open,
  onOpenChange,
  format,
  defaultText,
  mediaUrl,
  mediaFileName,
  draftId,
  onScheduled,
}: BufferScheduleDialogProps) {
  const [channels, setChannels] = useState<BufferChannel[]>([]);
  const [connectionMode, setConnectionMode] = useState<string>("disconnected");
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [channelId, setChannelId] = useState("");
  const [mode, setMode] = useState<BufferScheduleMode>("addToQueue");
  const [scheduledAt, setScheduledAt] = useState("");
  const [text, setText] = useState(defaultText);
  const [result, setResult] = useState<ScheduledPost | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(defaultText);
    setResult(null);
    setError(null);
  }, [defaultText, open]);

  async function loadChannels() {
    setLoading(true);
    setChannelError(null);
    try {
      const [statusRes, chRes] = await Promise.all([
        fetch("/api/buffer/status"),
        fetch("/api/buffer/channels"),
      ]);
      if (statusRes.ok) {
        const s = await statusRes.json();
        setOauthConfigured(Boolean(s.oauthConfigured));
        setConnectionMode(s.connection?.mode || "disconnected");
      }
      const data = (await chRes.json().catch(() => null)) as {
        channels?: BufferChannel[];
        error?: string;
      } | null;
      if (!chRes.ok) {
        setChannels([]);
        setChannelId("");
        setChannelError(
          data?.error || "Could not load your Buffer channels. Check Settings."
        );
        return;
      }
      const nextChannels = data?.channels ?? [];
      setChannels(nextChannels);
      const preferredService =
        format === "li_carousel" ? "linkedin" : "instagram";
      const match =
        nextChannels.find((c) => c.service === preferredService) ||
        nextChannels[0];
      setChannelId(match ? match.id : "");
    } catch {
      setChannels([]);
      setChannelId("");
      setChannelError("Could not reach Buffer channels endpoint.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      void loadChannels();
    }
  }, [open, format]);

  async function handleOneClickConnect() {
    if (oauthConfigured) {
      window.location.href = "/api/buffer/oauth/start";
      return;
    }
    setConnecting(true);
    try {
      await fetch("/api/buffer/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo" }),
      });
      await loadChannels();
    } finally {
      setConnecting(false);
    }
  }

  async function handleSubmit() {
    if (!channelId) return;
    if (mode === "customScheduled" && !scheduledAt.trim()) {
      setError("Choose a date and time for custom scheduling.");
      return;
    }

    let scheduledAtIso: string | undefined;
    if (mode === "customScheduled") {
      const parsed = new Date(scheduledAt);
      if (Number.isNaN(parsed.getTime())) {
        setError("Enter a valid scheduled date and time.");
        return;
      }
      scheduledAtIso = parsed.toISOString();
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/buffer/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftId,
          format,
          channelId,
          text,
          mediaUrl,
          mediaFileName,
          mode,
          scheduledAt: scheduledAtIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to schedule post");
      }
      setResult(data.post);
      onScheduled?.(data.post);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to schedule post");
    } finally {
      setSubmitting(false);
    }
  }

  const channelItems = channels.map((ch) => ({
    value: ch.id,
    label: `${ch.formattedUsername} (${ch.service})${ch.isMock ? " [Demo]" : ""}`,
  }));

  const isLiveConnected =
    connectionMode === "token" || connectionMode === "oauth";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Schedule to Buffer</DialogTitle>
          <DialogDescription>
            Send your repurposed caption and post details directly to your
            Buffer queue.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking Buffer channels...
          </div>
        ) : channelError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 text-center space-y-3">
            <p className="text-sm font-medium text-destructive">
              Could not load Buffer channels
            </p>
            <p className="text-xs text-muted-foreground">{channelError}</p>
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void loadChannels()}>
                Retry
              </Button>
              <Link href="/settings" onClick={() => onOpenChange(false)}>
                <Button size="sm">Open Settings</Button>
              </Link>
            </div>
          </div>
        ) : channels.length === 0 ? (
          isLiveConnected ? (
            <div className="rounded-lg border p-5 text-center space-y-3">
              <p className="text-sm font-medium">
                No Instagram or LinkedIn channels found in Buffer
              </p>
              <p className="text-xs text-muted-foreground">
                Connect an Instagram or LinkedIn channel in your Buffer
                workspace, then retry.
              </p>
              <div className="flex items-center justify-center gap-2">
                <Button variant="outline" size="sm" onClick={() => void loadChannels()}>
                  Refresh channels
                </Button>
                <Link href="/settings" onClick={() => onOpenChange(false)}>
                  <Button variant="secondary" size="sm">
                    Buffer Settings
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border p-5 text-center space-y-3">
              <p className="text-sm font-medium">
                Buffer is not connected yet
              </p>
              <p className="text-xs text-muted-foreground">
                Connect in one click—or paste your Buffer API key in Settings to
                schedule directly to your live Buffer queue.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  onClick={handleOneClickConnect}
                  disabled={connecting}
                  className="gap-2"
                >
                  <PlugZap className="h-4 w-4" />
                  {connecting
                    ? "Connecting..."
                    : oauthConfigured
                      ? "Connect with Buffer"
                      : "One-Click Connect Demo Buffer"}
                </Button>
                <Link href="/settings" onClick={() => onOpenChange(false)}>
                  <Button variant="outline">Connect Live Buffer Token</Button>
                </Link>
              </div>
            </div>
          )
        ) : result ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-medium text-sm">
              <CheckCircle2 className="h-4 w-4" />
              Scheduled to {result.channelName}
              {result.isMock && (
                <Badge variant="outline" className="ml-auto text-[11px]">
                  Demo Workspace
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Status: <span className="font-medium">{result.status}</span>
              {result.scheduledAt
                ? ` • ${new Date(result.scheduledAt).toLocaleString()}`
                : ""}
            </p>
            {result.isMock && (
              <p className="text-xs text-muted-foreground">
                Saved to the local Demo Buffer Queue. Connect your Buffer API
                key in{" "}
                <Link
                  href="/settings"
                  className="underline"
                  onClick={() => onOpenChange(false)}
                >
                  Settings
                </Link>{" "}
                to send posts to your live Buffer account.
              </p>
            )}
            <div className="flex gap-2">
              <Link
                href="/library?tab=queue"
                className="flex-1"
                onClick={() => onOpenChange(false)}
              >
                <Button className="w-full">View Buffer Queue</Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Buffer Channel</Label>
              <Select
                items={channelItems}
                value={channelId}
                onValueChange={(v) => v && setChannelId(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {channels.map((ch) => (
                    <SelectItem key={ch.id} value={ch.id}>
                      {ch.formattedUsername} ({ch.service})
                      {ch.isMock ? " [Demo]" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Delivery Mode</Label>
                <Select
                  items={DELIVERY_MODE_ITEMS}
                  value={mode}
                  onValueChange={(v) => v && setMode(v as BufferScheduleMode)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DELIVERY_MODE_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {mode === "customScheduled" && (
                <div className="space-y-1.5">
                  <Label>Scheduled Time</Label>
                  <Input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Post Caption / Copy</Label>
              <Textarea
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>

            {mediaUrl && (
              <div className="flex items-center gap-3 rounded-lg border p-2.5 bg-muted/20">
                <video
                  src={mediaUrl}
                  className="h-14 w-12 rounded object-cover bg-black shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">
                    {mediaFileName || "Uploaded Reel Video"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Attached video will be scheduled with this Buffer post
                  </p>
                </div>
              </div>
            )}

            {format !== "reel" && (
              <p className="text-xs text-muted-foreground">
                Tip: Export your 1080×1350 slides as PNGs (Instagram) or PDF
                (LinkedIn) from the studio to attach them to this Buffer post.
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2"
              >
                {error}
              </p>
            )}

            <Button
              className="w-full gap-2"
              onClick={handleSubmit}
              disabled={
                submitting ||
                !text.trim() ||
                (mode === "customScheduled" && !scheduledAt.trim())
              }
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? "Sending to Buffer..." : "Confirm & Schedule"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
