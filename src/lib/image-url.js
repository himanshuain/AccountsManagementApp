
const IMAGEKIT_URL_ENDPOINT = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT || "";

export function isCdnConfigured() {
  return !!IMAGEKIT_URL_ENDPOINT;
}

export function isStorageKey(value) {
  if (!value || typeof value !== "string") return false;
  return (
    !value.startsWith("http://") && !value.startsWith("https://") && !value.startsWith("data:")
  );
}

export function isImageKitUrl(value) {
  if (!value || typeof value !== "string") return false;
  return value.includes("ik.imagekit.io");
}

export function isDataUrl(value) {
  if (!value || typeof value !== "string") return false;
  return value.startsWith("data:");
}

export function extractStorageKeyFromUrl(url) {
  if (!url || !isImageKitUrl(url)) return null;

  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split("/").filter(Boolean);

    if (pathParts.length < 2) return null;

    let startIndex = 1;
    if (pathParts[1]?.startsWith("tr:")) {
      startIndex = 2;
    }

    return pathParts.slice(startIndex).join("/");
  } catch (e) {
    console.error("[ImageURL] Error extracting storage key:", e);
    return null;
  }
}

export function resolveImageUrl(value) {
  if (!value || typeof value !== "string") return "";

  if (isDataUrl(value) || value.startsWith("blob:")) {
    return value;
  }

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  if (isCdnConfigured()) {
    const cleanKey = value.startsWith("/") ? value.slice(1) : value;
    return `${IMAGEKIT_URL_ENDPOINT}/${cleanKey}`;
  }

  return value;
}

export function buildTransformUrl(value, transformString) {
  if (!value || !transformString) return resolveImageUrl(value);

  const fullUrl = resolveImageUrl(value);

  if (isDataUrl(fullUrl)) {
    return fullUrl;
  }

  if (!fullUrl.includes("ik.imagekit.io")) {
    return fullUrl;
  }

  try {
    const url = new URL(fullUrl);
    const pathParts = url.pathname.split("/").filter(Boolean);

    if (pathParts.length < 2) return fullUrl;

    const imagekitId = pathParts[0];

    let filePath;
    if (pathParts[1]?.startsWith("tr:")) {
      filePath = pathParts.slice(2).join("/");
    } else {
      filePath = pathParts.slice(1).join("/");
    }

    url.pathname = `/${imagekitId}/tr:${transformString}/${filePath}`;

    return url.toString();
  } catch (e) {
    console.error("[ImageURL] Error building transform URL:", e);
    return fullUrl;
  }
}

export function getImageUrls(value, options = {}) {
  const emptyResult = { src: "", lqip: "", thumbnail: "", medium: "", original: "" };

  if (!value || typeof value !== "string") {
    return emptyResult;
  }

  if (isDataUrl(value) || value.startsWith("blob:")) {
    return {
      src: value,
      lqip: value,
      thumbnail: value,
      medium: value,
      original: value,
    };
  }

  const originalUrl = resolveImageUrl(value);

  if (!originalUrl.includes("ik.imagekit.io")) {
    return {
      src: originalUrl,
      lqip: originalUrl,
      thumbnail: originalUrl,
      medium: originalUrl,
      original: originalUrl,
    };
  }

  const { width, height, quality = 80, blur } = options;

  const transforms = [];
  if (width) transforms.push(`w-${width}`);
  if (height) transforms.push(`h-${height}`);
  if (quality) transforms.push(`q-${quality}`);
  if (blur) transforms.push(`bl-${blur}`);
  transforms.push("f-auto"); 
  transforms.push("pr-true"); 

  const mainTransform = transforms.join(",");

  const lqipTransform = "w-40,q-20,bl-30,f-auto";

  const thumbnailTransform = "w-200,h-200,q-60,c-at_max,f-auto";

  const mediumTransform = "w-400,q-70,f-auto,pr-true";

  return {
    src: buildTransformUrl(value, mainTransform),
    lqip: buildTransformUrl(value, lqipTransform),
    thumbnail: buildTransformUrl(value, thumbnailTransform),
    medium: buildTransformUrl(value, mediumTransform),
    original: originalUrl,
  };
}

export function generateSrcSet(value, widths = [320, 640, 768, 1024, 1280]) {
  const fullUrl = resolveImageUrl(value);

  if (!fullUrl || !fullUrl.includes("ik.imagekit.io")) return "";

  return widths
    .map(w => {
      const transform = `w-${w},q-75,f-auto`;
      return `${buildTransformUrl(value, transform)} ${w}w`;
    })
    .join(", ");
}

export function normalizeToStorageKey(value) {
  if (!value || typeof value !== "string") return value;

  if (isStorageKey(value)) {
    return value;
  }

  if (isImageKitUrl(value)) {
    const extracted = extractStorageKeyFromUrl(value);
    return extracted || value;
  }

  return value;
}

export function getComparableImageRefs(value) {
  if (!value || typeof value !== "string" || isDataUrl(value)) return [];

  const refs = new Set();
  if (isStorageKey(value)) refs.add(value);
  if (value.startsWith("http://") || value.startsWith("https://")) refs.add(value);

  const key = normalizeToStorageKey(value);
  if (key && isStorageKey(key)) refs.add(key);

  return [...refs];
}

export function buildImageRefIndex(values) {
  const index = new Set();
  for (const v of values || []) {
    getComparableImageRefs(v).forEach(r => index.add(r));
  }
  return index;
}

export function isImageRefInIndex(ref, index) {
  return getComparableImageRefs(ref).some(r => index.has(r));
}

export function findRemovedImageRefs(oldList, newList) {
  const newIndex = buildImageRefIndex(newList);
  const removed = [];
  for (const old of oldList || []) {
    if (!isImageRefInIndex(old, newIndex)) removed.push(old);
  }
  return removed;
}

export function isSameImageRef(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return isImageRefInIndex(a, buildImageRefIndex([b]));
}

export function processImageArray(values) {
  if (!Array.isArray(values)) return [];

  return values
    .filter(v => v && typeof v === "string")
    .map(value => ({
      storageKey: normalizeToStorageKey(value),
      url: resolveImageUrl(value),
      urls: getImageUrls(value),
    }));
}

export default {
  isCdnConfigured,
  isStorageKey,
  isImageKitUrl,
  isDataUrl,
  extractStorageKeyFromUrl,
  resolveImageUrl,
  buildTransformUrl,
  getImageUrls,
  generateSrcSet,
  normalizeToStorageKey,
  getComparableImageRefs,
  buildImageRefIndex,
  isImageRefInIndex,
  findRemovedImageRefs,
  isSameImageRef,
  processImageArray,
};
