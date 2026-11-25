import { NextRequest, NextResponse } from "next/server";
import { resolveBufferOAuthSettings } from "@/lib/buffer-settings";
import { saveBufferTokenState } from "@/lib/buffer-tokens";
import { requireViewer } from "@/lib/viewer";

const STATE_COOKIE = "buffer_oauth_state";
const VERIFIER_COOKIE = "buffer_oauth_verifier";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const origin = req.nextUrl.origin;
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");
  const state = req.nextUrl.searchParams.get("state");
  const expected = req.cookies.get(STATE_COOKIE)?.value;
  const codeVerifier = req.cookies.get(VERIFIER_COOKIE)?.value;

  if (error || !code || !state || !expected || state !== expected || !codeVerifier) {
    const response = NextResponse.redirect(
      new URL("/?buffer=oauth_cancelled", origin)
    );
    response.cookies.set(STATE_COOKIE, "", { path: "/", maxAge: 0 });
    response.cookies.set(VERIFIER_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }

  const oauth = await resolveBufferOAuthSettings();
  const clientId = oauth.clientId;
  const clientSecret = oauth.clientSecret;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/?buffer=oauth_missing_env", origin));
  }

  try {
    const form = new URLSearchParams();
    form.append("client_id", clientId);
    form.append("client_secret", clientSecret);
    form.append("redirect_uri", `${origin}/api/buffer/oauth/callback`);
    form.append("code", code);
    form.append("code_verifier", codeVerifier);
    form.append("grant_type", "authorization_code");

    const tokenRes = await fetch("https://auth.buffer.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });

    if (!tokenRes.ok) {
      const detail = await tokenRes.text().catch(() => "");
      console.error("Buffer OAuth token exchange failed:", tokenRes.status, detail);
      return NextResponse.redirect(new URL("/?buffer=oauth_failed", origin));
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/?buffer=oauth_failed", origin));
    }

    await saveBufferTokenState({
      mode: "oauth",
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresInSeconds: tokenData.expires_in,
      organizationName: "Buffer Connected (OAuth)",
    });

    const response = NextResponse.redirect(new URL("/?buffer=connected", origin));
    response.cookies.set(STATE_COOKIE, "", { path: "/", maxAge: 0 });
    response.cookies.set(VERIFIER_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/?buffer=oauth_failed", origin));
  }
}
