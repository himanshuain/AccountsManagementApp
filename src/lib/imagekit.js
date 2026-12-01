
import {
  isCdnConfigured,
  isStorageKey,
  isImageKitUrl,
  isDataUrl,
  resolveImageUrl,
  buildTransformUrl,
  getImageUrls,
  generateSrcSet,
  normalizeToStorageKey,
} from "./image-url";

export {
  isCdnConfigured,
  isStorageKey,
  isImageKitUrl,
  isDataUrl,
  resolveImageUrl,
  buildTransformUrl,
  getImageUrls,
  generateSrcSet,
  normalizeToStorageKey,
};

const IMAGEKIT_URL_ENDPOINT = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT || "";
const IMAGEKIT_PUBLIC_KEY = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY || "";

export function isImageKitConfigured() {
  return isCdnConfigured();
}

export function getImageKitUrlEndpoint() {
  return IMAGEKIT_URL_ENDPOINT;
}

export function getOptimizedImageUrl(value, options = {}) {
  return getImageUrls(value, options);
}

export function getTransformedUrl(value, options = {}) {
  if (!value) return "";

  const fullUrl = resolveImageUrl(value);

  if (isDataUrl(fullUrl)) return fullUrl;

  if (!fullUrl.includes("ik.imagekit.io")) return fullUrl;

  const transforms = [];
  if (options.width) transforms.push(`w-${options.width}`);
  if (options.height) transforms.push(`h-${options.height}`);
  if (options.quality) transforms.push(`q-${options.quality}`);
  if (options.blur) transforms.push(`bl-${options.blur}`);
  if (options.crop) transforms.push(`c-${options.crop}`);
  if (options.format !== false) transforms.push("f-auto");
  if (options.progressive !== false) transforms.push("pr-true");

  return buildTransformUrl(value, transforms.join(","));
}

export async function uploadToImageKit(file, folder = "general", fileName = null) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Upload failed");
  }

  const result = await response.json();

  return {
    storageKey: result.storageKey,
    url: resolveImageUrl(result.storageKey),
  };
}

export async function getUploadAuthParams() {
  const response = await fetch("/api/imagekit/auth");
  if (!response.ok) {
    throw new Error("Failed to get upload authentication");
  }
  return response.json();
}

export async function deleteFromImageKit(fileId) {
  console.warn("[ImageKit] deleteFromImageKit is deprecated. Use server-side deletion.");
  return false;
}

const imageKitUtils = {
  isImageKitConfigured,
  isCdnConfigured,
  getImageKitUrlEndpoint,
  getOptimizedImageUrl,
  getTransformedUrl,
  generateSrcSet,
  uploadToImageKit,
  deleteFromImageKit,
  resolveImageUrl,
  normalizeToStorageKey,
};

export default imageKitUtils;
