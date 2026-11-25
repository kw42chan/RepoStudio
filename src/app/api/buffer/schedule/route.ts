import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BufferApiError, scheduleBufferPost } from "@/lib/buffer";
import { rejectNonJson } from "@/lib/json-body";
import { requireViewer } from "@/lib/viewer";

const schema = z.object({
  draftId: z.string().optional(),
  format: z.enum(["reel", "ig_carousel", "li_carousel"]),
  channelId: z.string().min(1),
  text: z.string().min(1),
  mediaUrl: z.string().optional(),
  mediaFileName: z.string().optional(),
  mode: z.enum(["addToQueue", "shareNow", "customScheduled"]),
  scheduledAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  const rejected = rejectNonJson(req);
  if (rejected) return rejected;
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid schedule payload" },
        { status: 400 }
      );
    }

    const result = await scheduleBufferPost({
      ...parsed.data,
      publicOrigin: req.nextUrl.origin,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof BufferApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Buffer schedule error:", err);
    return NextResponse.json(
      { error: "Failed to schedule post to Buffer." },
      { status: 500 }
    );
  }
}
