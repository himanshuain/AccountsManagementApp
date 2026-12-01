import { NextResponse } from "next/server";
import { uploadToR2, generateStorageKey, isR2Configured, existsInR2 } from "@/lib/r2-storage";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_SIZE = 10 * 1024 * 1024; 
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
];
const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "heic", "heif"];
const ALLOWED_FOLDERS = [
  "general",
  "suppliers",
  "customers",
  "bills",
  "receipts",
  "payments",
  "khata",
  "qr-codes",
];

function validateFileSignature(buffer) {
  const bytes = new Uint8Array(buffer.slice(0, 12));

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }

  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }

  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return "image/heic";
  }

  return null;
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folder = formData.get("folder") || "general";

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { success: false, error: "Storage not configured. Please set up R2 credentials." },
        { status: 500 }
      );
    }

    const sanitizedFolder = folder.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!ALLOWED_FOLDERS.includes(sanitizedFolder)) {
      console.warn(`[Upload] Invalid folder attempted: ${folder}`);
      return NextResponse.json(
        { success: false, error: "Invalid folder specified" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`,
        },
        { status: 400 }
      );
    }

    const extension = file.name?.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Only images are allowed." },
        { status: 400 }
      );
    }

    const declaredMimeType = file.type?.toLowerCase() || "";
    if (!ALLOWED_MIME_TYPES.includes(declaredMimeType)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Only images are allowed." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();

    const detectedMimeType = validateFileSignature(arrayBuffer);
    if (!detectedMimeType) {
      console.warn(`[Upload] File signature validation failed for: ${file.name}`);
      return NextResponse.json(
        { success: false, error: "Invalid file format. File does not appear to be a valid image." },
        { status: 400 }
      );
    }

    const storageKey = generateStorageKey(sanitizedFolder, file.name);

    const result = await uploadToR2(arrayBuffer, storageKey, detectedMimeType);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Upload failed" },
        { status: 500 }
      );
    }

    const verified = await existsInR2(result.storageKey);
    if (!verified) {
      console.warn("[Upload] HeadObject miss after PutObject (continuing):", result.storageKey);
    }

    return NextResponse.json({
      success: true,
      storageKey: result.storageKey,
      url: result.storageKey,
    });
  } catch (error) {
    console.error("[Upload] Failed:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
