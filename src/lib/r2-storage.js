
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getAwsTlsRequestHandler } from "@/lib/dev-tls";

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "shop-images";

export function isR2Configured() {
  return !!(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET_NAME);
}

function getR2Client() {
  if (!isR2Configured()) {
    throw new Error("R2 is not configured. Check environment variables.");
  }

  const tlsHandler = getAwsTlsRequestHandler();
  return new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
    ...(tlsHandler ? { requestHandler: tlsHandler } : {}),
  });
}

export function generateStorageKey(folder, originalFilename) {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 8);
  const extension = originalFilename?.split(".").pop()?.toLowerCase() || "jpg";

  const sanitizedFolder = folder.replace(/^\/+|\/+$/g, "").replace(/[^a-zA-Z0-9-_/]/g, "");

  return `${sanitizedFolder}/${timestamp}-${randomStr}.${extension}`;
}

export async function uploadToR2(fileData, storageKey, contentType = "image/jpeg") {
  try {
    const client = getR2Client();

    let buffer;
    if (Buffer.isBuffer(fileData)) {
      buffer = fileData;
    } else if (fileData instanceof ArrayBuffer) {
      buffer = Buffer.from(fileData);
    } else if (fileData instanceof Blob) {
      const arrayBuffer = await fileData.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    } else {
      throw new Error("Invalid file data type");
    }

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: storageKey,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable", 
    });

    await client.send(command);

    console.log(`[R2] Uploaded: ${storageKey}`);
    return { success: true, storageKey };
  } catch (error) {
    console.error("[R2] Upload error:", error);
    return { success: false, storageKey, error: error.message };
  }
}

export async function deleteFromR2(storageKey) {
  if (!storageKey) return false;

  try {
    const client = getR2Client();

    const command = new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: storageKey,
    });

    await client.send(command);
    console.log(`[R2] Deleted: ${storageKey}`);
    return true;
  } catch (error) {
    console.error("[R2] Delete error:", error);
    return false;
  }
}

export async function deleteMultipleFromR2(storageKeys) {
  const result = { deleted: 0, failed: 0 };

  if (!isR2Configured()) {
    return result;
  }

  const validKeys = (storageKeys || []).filter(
    key => key && typeof key === "string" && !key.startsWith("data:")
  );

  if (validKeys.length === 0) {
    return result;
  }

  for (const key of validKeys) {
    const deleted = await deleteFromR2(key);
    if (deleted) {
      result.deleted++;
    } else {
      result.failed++;
    }
  }

  return result;
}

export async function existsInR2(storageKey) {
  if (!storageKey || !isR2Configured()) return false;

  try {
    const client = getR2Client();

    const command = new HeadObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: storageKey,
    });

    await client.send(command);
    return true;
  } catch (error) {
    if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
      return false;
    }
    console.error("[R2] Exists check error:", error);
    return false;
  }
}

export async function getObjectFromR2(storageKey) {
  if (!storageKey || !isR2Configured()) return null;

  try {
    const client = getR2Client();
    const command = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: storageKey,
    });
    const response = await client.send(command);
    const bytes = await response.Body?.transformToByteArray?.();
    if (!bytes || bytes.length === 0) return null;
    return {
      data: Buffer.from(bytes),
      contentType: response.ContentType || "image/jpeg",
    };
  } catch (error) {
    if (error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404) {
      return null;
    }
    console.error("[R2] GetObject error:", error);
    return null;
  }
}

export async function getR2StorageStats() {
  if (!isR2Configured()) {
    return { success: false, error: "R2 is not configured" };
  }

  try {
    const client = getR2Client();
    let totalSize = 0;
    let fileCount = 0;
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
          totalSize += obj.Size || 0;
          fileCount++;
        }
      }

      continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (continuationToken);

    const R2_FREE_TIER_STORAGE = 10 * 1024 * 1024 * 1024; 
    const usedPercentage = (totalSize / R2_FREE_TIER_STORAGE) * 100;

    return {
      success: true,
      data: {
        used: totalSize,
        total: R2_FREE_TIER_STORAGE,
        usedFormatted: formatBytes(totalSize),
        totalFormatted: formatBytes(R2_FREE_TIER_STORAGE),
        usedPercentage: Math.round(usedPercentage * 100) / 100,
        fileCount,
        remaining: R2_FREE_TIER_STORAGE - totalSize,
        remainingFormatted: formatBytes(R2_FREE_TIER_STORAGE - totalSize),
      },
    };
  } catch (error) {
    console.error("[R2] Storage stats error:", error);
    return { success: false, error: error.message };
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

const r2Storage = {
  isR2Configured,
  generateStorageKey,
  uploadToR2,
  deleteFromR2,
  deleteMultipleFromR2,
  existsInR2,
  getObjectFromR2,
  getR2StorageStats,
};

export default r2Storage;
