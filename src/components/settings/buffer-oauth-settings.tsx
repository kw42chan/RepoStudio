"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicBufferOAuthSettings } from "@/lib/buffer-settings";

interface BufferOAuthSettingsProps {
  oauth?: PublicBufferOAuthSettings;
  oauthConfigured: boolean;
  loading: boolean;
  parentBusy: boolean;
  onChanged: () => Promise<void>;
}

export function BufferOAuthSettings({
  oauth,
  oauthConfigured,
  loading,
  parentBusy,
  onChanged,
}: BufferOAuthSettingsProps) {
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [callbackUrl, setCallbackUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setCallbackUrl(`${window.location.origin}/api/buffer/oauth/callback`);
  }, []);

  const disabled = busy || parentBusy;

  async function save() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/settings/buffer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not save Buffer OAuth credentials.");
        return;
      }
      setClientId("");
      setClientSecret("");
      setMessage("Buffer OAuth credentials saved. You can now click Connect with Buffer (OAuth).");
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/settings/buffer", { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not remove Buffer OAuth credentials.");
        return;
      }
      setMessage("Saved Buffer OAuth credentials removed. Environment settings apply if available.");
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-2 border-t space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-medium">Buffer OAuth App Credentials</Label>
        <span className="text-xs text-muted-foreground">
          {loading
            ? "Loading..."
            : !oauthConfigured
              ? "Not configured"
              : oauth?.source === "settings"
                ? `Configured (${oauth.clientIdPreview}) · saved in Settings`
                : `Configured (${oauth?.clientIdPreview}) · from server environment`}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="buffer-client-id" className="text-xs text-muted-foreground">
            Client ID
          </Label>
          <Input
            id="buffer-client-id"
            spellCheck={false}
            placeholder={
              oauth?.hasClientId
                ? `${oauth.clientIdPreview} — leave blank to keep`
                : "Buffer Client ID..."
            }
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setMessage("");
            }}
            disabled={disabled}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="buffer-client-secret" className="text-xs text-muted-foreground">
            Client Secret
          </Label>
          <Input
            id="buffer-client-secret"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            placeholder={
              oauth?.hasClientSecret
                ? "Secret saved — leave blank to keep"
                : "Buffer Client Secret..."
            }
            value={clientSecret}
            onChange={(e) => {
              setClientSecret(e.target.value);
              setMessage("");
            }}
            disabled={disabled}
          />
        </div>
      </div>
      {callbackUrl && (
        <p className="text-xs text-muted-foreground">
          Callback URL for Buffer app settings:{" "}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
            {callbackUrl}
          </code>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={save}
          disabled={
            disabled ||
            (!clientId.trim() && !oauth?.hasClientId) ||
            (!clientSecret.trim() && !oauth?.hasClientSecret)
          }
        >
          Save OAuth credentials
        </Button>
        {oauth?.source === "settings" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={remove}
            disabled={disabled}
          >
            Remove saved credentials
          </Button>
        )}
      </div>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
