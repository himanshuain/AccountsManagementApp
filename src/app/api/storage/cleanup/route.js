import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase";
import { deleteMultipleFromR2, isR2Configured } from "@/lib/r2-storage";
import { collectAllDatabaseImageRefs } from "@/lib/collect-database-images";
import { normalizeToStorageKey, isStorageKey } from "@/lib/image-url";
import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";

export const dynamic = "force-dynamic";
export const maxDuration = 60; 

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "shop-images";

function getR2Client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

async function listAllR2Files() {
  const client = getR2Client();
  const allFiles = [];
  let continuationToken;

  do {
    const command = new ListObjectsV2Command({
      Bucket: R2_BUCKET_NAME,
      ContinuationToken: continuationToken,
      MaxKeys: 1000,
    });

    const response = await client.send(command);

    if (response.Contents) {
      for (const obj of response.Contents) {
        if (obj.Key) {
          allFiles.push(obj.Key);
        }
      }
    }

    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
  } while (continuationToken);

  return allFiles;
}

function isR2KeyReferenced(r2Key, dbRefs) {
  if (dbRefs.has(r2Key)) return true;
  for (const ref of dbRefs) {
    const normalized = normalizeToStorageKey(ref);
    if (normalized === r2Key && isStorageKey(normalized)) return true;
  }
  return false;
}

export async function GET(request) {
  try {
    if (!isR2Configured()) {
      return NextResponse.json(
        { success: false, error: "R2 storage not configured" },
        { status: 500 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    console.log("[Cleanup] Starting orphaned files analysis...");

    const r2Files = await listAllR2Files();
    console.log(`[Cleanup] Found ${r2Files.length} files in R2`);

    const dbImages = await collectAllDatabaseImageRefs();
    console.log(`[Cleanup] Found ${dbImages.size} image references in database`);

    const orphanedFiles = r2Files.filter(file => !isR2KeyReferenced(file, dbImages));
    console.log(`[Cleanup] Found ${orphanedFiles.length} orphaned files`);

    const byFolder = {};
    orphanedFiles.forEach(file => {
      const folder = file.split("/")[0] || "root";
      if (!byFolder[folder]) byFolder[folder] = [];
      byFolder[folder].push(file);
    });

    return NextResponse.json({
      success: true,
      analysis: {
        totalR2Files: r2Files.length,
        totalDbReferences: dbImages.size,
        orphanedCount: orphanedFiles.length,
        orphanedByFolder: Object.keys(byFolder).reduce((acc, folder) => {
          acc[folder] = byFolder[folder].length;
          return acc;
        }, {}),
      },
      orphanedFiles: orphanedFiles,
      message: orphanedFiles.length > 0
        ? `Found ${orphanedFiles.length} orphaned files. Use POST request to delete them.`
        : "No orphaned files found. Storage is clean!",
    });
  } catch (error) {
    console.error("[Cleanup] Analysis error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    if (!isR2Configured()) {
      return NextResponse.json(
        { success: false, error: "R2 storage not configured" },
        { status: 500 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => ({}));
    if (!body.confirm) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Please include { \"confirm\": true } in the request body to proceed with deletion" 
        },
        { status: 400 }
      );
    }

    console.log("[Cleanup] Starting orphaned files deletion...");

    const r2Files = await listAllR2Files();
    console.log(`[Cleanup] Found ${r2Files.length} files in R2`);

    const dbImages = await collectAllDatabaseImageRefs();
    console.log(`[Cleanup] Found ${dbImages.size} image references in database`);

    const orphanedFiles = r2Files.filter(file => !isR2KeyReferenced(file, dbImages));
    console.log(`[Cleanup] Found ${orphanedFiles.length} orphaned files to delete`);

    if (orphanedFiles.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No orphaned files to delete. Storage is already clean!",
        deleted: 0,
        failed: 0,
      });
    }

    const result = await deleteMultipleFromR2(orphanedFiles);

    console.log(`[Cleanup] Deletion complete: ${result.deleted} deleted, ${result.failed} failed`);

    return NextResponse.json({
      success: true,
      message: `Cleanup complete. Deleted ${result.deleted} orphaned files.`,
      deleted: result.deleted,
      failed: result.failed,
      deletedFiles: orphanedFiles,
    });
  } catch (error) {
    console.error("[Cleanup] Deletion error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

