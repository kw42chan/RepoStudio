import { NextRequest, NextResponse } from "next/server";
import { BufferApiError, listBufferPosts } from "@/lib/buffer";
import { requireViewer } from "@/lib/viewer";

export async function GET(req: NextRequest) {
  const viewer = await requireViewer(req);
  if (viewer) return viewer;
  try {
    const data = await listBufferPosts();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof BufferApiError) {
      return NextResponse.json(
        { error: err.message, posts: [], isMock: false },
        { status: err.status }
      );
    }
    console.error("Buffer posts error:", err);
    return NextResponse.json(
      { error: "Failed to load Buffer posts.", posts: [], isMock: false },
      { status: 500 }
    );
  }
}
