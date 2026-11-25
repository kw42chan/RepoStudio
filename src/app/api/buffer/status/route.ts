import { NextRequest, NextResponse } from "next/server";
import { publicBufferOAuthSettings } from "@/lib/buffer-settings";
import { readStore } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const [store, oauth] = await Promise.all([
    readStore(),
    publicBufferOAuthSettings(),
  ]);
  return NextResponse.json({
    connection: {
      mode: store.bufferConnection.mode,
      organizationName: store.bufferConnection.organizationName,
      connectedAt: store.bufferConnection.connectedAt,
      hasToken: Boolean(
        store.bufferConnection.accessToken || process.env.BUFFER_ACCESS_TOKEN
      ),
    },
    oauthConfigured: oauth.configured,
    oauth,
    envTokenConfigured: Boolean(process.env.BUFFER_ACCESS_TOKEN),
  });
}
