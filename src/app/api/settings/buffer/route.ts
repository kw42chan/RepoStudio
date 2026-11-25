import { NextRequest, NextResponse } from "next/server";
import {
  bufferOAuthInput,
  publicBufferOAuthSettings,
  removeBufferOAuthSettings,
  saveBufferOAuthSettings,
} from "@/lib/buffer-settings";
import { rejectNonJson } from "@/lib/json-body";
import { requireViewer } from "@/lib/viewer";

const respond = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

async function guard(req: NextRequest) {
  const denied = await requireViewer(req);
  if (denied) return denied;
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) {
    return respond(
      { error: "Use Settings from this app to change the connection." },
      403
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  const denied = await requireViewer(req);
  if (denied) return denied;
  try {
    return respond(await publicBufferOAuthSettings());
  } catch {
    return respond({ error: "Could not read Buffer OAuth settings." }, 500);
  }
}

export async function PUT(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  const rejected = rejectNonJson(req);
  if (rejected) return rejected;
  try {
    const reader = req.body?.getReader();
    if (!reader) return respond({ error: "Enter valid Buffer OAuth credentials." }, 400);
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return respond({ error: "Settings are too large." }, 413);
      }
      chunks.push(value);
    }
    const input = bufferOAuthInput.safeParse(
      JSON.parse(Buffer.concat(chunks).toString("utf8"))
    );
    if (!input.success) {
      return respond({ error: "Enter valid Buffer OAuth credentials." }, 400);
    }
    return respond(await saveBufferOAuthSettings(input.data));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return respond({ error: "Enter valid Buffer OAuth credentials." }, 400);
    }
    if (error instanceof Error && error.message === "BUFFER_OAUTH_REQUIRED") {
      return respond(
        { error: "Enter both Buffer Client ID and Client Secret." },
        400
      );
    }
    return respond(
      {
        error:
          "Could not save Buffer credentials. Check that the server's data folder is writable.",
      },
      500
    );
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  try {
    return respond(await removeBufferOAuthSettings());
  } catch {
    return respond(
      { error: "Could not remove saved Buffer credentials." },
      500
    );
  }
}
