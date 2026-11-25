import { NextRequest, NextResponse } from "next/server";
import { publicBufferOAuthSettings } from "@/lib/buffer-settings";
import { getBufferTokenSummary } from "@/lib/buffer-tokens";
import { requireViewer } from "@/lib/viewer";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const [connection, oauth] = await Promise.all([
    getBufferTokenSummary(),
    publicBufferOAuthSettings(),
  ]);
  return NextResponse.json({
    connection,
    oauthConfigured: oauth.configured,
    oauth,
    envTokenConfigured: Boolean(process.env.BUFFER_ACCESS_TOKEN),
  });
}
