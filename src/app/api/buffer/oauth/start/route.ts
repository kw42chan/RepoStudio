import { createHash, randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveBufferOAuthSettings } from "@/lib/buffer-settings";
import { requireViewer } from "@/lib/viewer";

const STATE_COOKIE = "buffer_oauth_state";
const VERIFIER_COOKIE = "buffer_oauth_verifier";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const origin = req.nextUrl.origin;
  const redirectUri = `${origin}/api/buffer/oauth/callback`;
  const oauth = await resolveBufferOAuthSettings();

  if (!oauth.configured) {
    return NextResponse.redirect(new URL("/?buffer=oauth_missing_env", origin));
  }

  const clientId = oauth.clientId;
  const state = randomBytes(16).toString("hex");
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const authorizeUrl = new URL("https://auth.buffer.com/auth");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set(
    "scope",
    "account:read posts:read posts:write offline_access"
  );
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: origin.startsWith("https:"),
    path: "/",
    maxAge: 10 * 60,
  };
  const response = NextResponse.redirect(authorizeUrl.toString());
  response.cookies.set(STATE_COOKIE, state, cookieOptions);
  response.cookies.set(VERIFIER_COOKIE, codeVerifier, cookieOptions);
  return response;
}
