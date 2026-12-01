import { NextResponse } from "next/server";
import { deleteFromR2, isR2Configured } from "@/lib/r2-storage";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const body = await request.json();
    const { storageKey } = body;

    if (!storageKey) {
      return NextResponse.json(
        { success: false, error: "No storage key provided" },
        { status: 400 }
      );
    }

    if (storageKey.startsWith("data:")) {
      return NextResponse.json({ success: true, message: "Data URL, nothing to delete" });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { success: false, error: "Storage not configured" },
        { status: 500 }
      );
    }

    const keyPattern = /^[a-z0-9-]+\/[0-9]+-[a-z0-9]+\.[a-z]+$/i;
    if (!keyPattern.test(storageKey)) {
      console.warn(`[Delete] Invalid storage key format: ${storageKey}`);
      return NextResponse.json(
        { success: false, error: "Invalid storage key format" },
        { status: 400 }
      );
    }

    const deleted = await deleteFromR2(storageKey);

    if (deleted) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ success: false, error: "Failed to delete file" }, { status: 500 });
    }
  } catch (error) {
    console.error("[Delete] Failed:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
