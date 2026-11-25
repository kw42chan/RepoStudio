import { NextRequest, NextResponse } from "next/server";
import { BufferApiError, listBufferChannels } from "@/lib/buffer";
import { requireViewer } from "@/lib/viewer";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  try {
    const data = await listBufferChannels();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof BufferApiError) {
      return NextResponse.json(
        { error: err.message, channels: [], isMock: false },
        { status: err.status }
      );
    }
    console.error("Buffer channels error:", err);
    return NextResponse.json(
      { error: "Failed to load Buffer channels.", channels: [], isMock: false },
      { status: 500 }
    );
  }
}
