
const supportsWebP = () => {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  return canvas.toDataURL("image/webp").indexOf("data:image/webp") === 0;
};

export async function compressImage(file, options = {}) {
  const {
    maxWidth = 2200, 
    maxHeight = 2200,
    quality = 0.9, 
    maxSizeKB = 1500, 
    useWebP = false, 
  } = options;

  if (file.size < 50 * 1024) {
    return file;
  }

  if (!file.type.startsWith("image/")) {
    return file;
  }

  const canUseWebP = useWebP && supportsWebP();
  const outputFormat = canUseWebP ? "image/webp" : "image/jpeg";
  const outputExtension = canUseWebP ? ".webp" : ".jpg";

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = event => {
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(img.src);

        let { width, height } = img;
        const originalWidth = width;
        const originalHeight = height;

        const maxDimension = Math.max(maxWidth, maxHeight);
        const currentMaxDimension = Math.max(width, height);

        if (currentMaxDimension > maxDimension) {
          const scale = maxDimension / currentMaxDimension;
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        if (file.size > 8 * 1024 * 1024 && Math.max(width, height) > 1600) {
          const additionalScale = 1600 / Math.max(width, height);
          width = Math.round(width * additionalScale);
          height = Math.round(height * additionalScale);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d", {
          alpha: false, 
          desynchronized: true, 
        });

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);

        ctx.drawImage(img, 0, 0, width, height);

        const compressWithQuality = currentQuality => {
          canvas.toBlob(
            blob => {
              if (!blob) {
                console.warn("[Image Compression] Blob creation failed, returning original");
                resolve(file);
                return;
              }

              const currentSizeKB = blob.size / 1024;

              if (currentSizeKB > maxSizeKB && currentQuality > 0.5) {
                const reduction = currentSizeKB > maxSizeKB * 2 ? 0.1 : 0.05;
                compressWithQuality(currentQuality - reduction);
                return;
              }

              const baseName = file.name.replace(/\.[^.]+$/, "");
              const newFileName = `${baseName}${outputExtension}`;

              const compressedFile = new File([blob], newFileName, {
                type: outputFormat,
                lastModified: Date.now(),
              });

              const originalSizeKB = Math.round(file.size / 1024);
              const compressedSizeKB = Math.round(compressedFile.size / 1024);
              const savings = Math.round(((file.size - compressedFile.size) / file.size) * 100);
              const dimensionChange = `${originalWidth}x${originalHeight} → ${width}x${height}`;

              console.log(
                `[Image Compression] ${originalSizeKB}KB → ${compressedSizeKB}KB (${savings}% reduction) | ${dimensionChange} | Format: ${outputFormat}`
              );

              canvas.width = 0;
              canvas.height = 0;

              resolve(compressedFile);
            },
            outputFormat,
            currentQuality
          );
        };

        let startingQuality = quality;
        if (file.size > 8 * 1024 * 1024) {
          startingQuality = 0.75; 
        } else if (file.size > 4 * 1024 * 1024) {
          startingQuality = 0.8;
        }

        compressWithQuality(startingQuality);
      };

      img.onerror = () => {
        console.warn("[Image Compression] Image loading failed, returning original");
        resolve(file);
      };

      const blob = new Blob([event.target.result]);
      img.src = URL.createObjectURL(blob);
    };

    reader.onerror = () => {
      console.warn("[Image Compression] File reading failed, returning original");
      resolve(file);
    };

    reader.readAsArrayBuffer(file);
  });
}

export async function compressImages(files, options = {}) {
  const results = [];
  for (const file of files) {
    const compressed = await compressImage(file, options);
    results.push(compressed);
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  return results;
}

export async function compressForThumbnail(file) {
  return compressImage(file, {
    maxWidth: 200,
    maxHeight: 200,
    quality: 0.6,
    maxSizeKB: 30,
    useWebP: true,
  });
}

export async function compressForBill(file) {
  return compressImage(file, {
    maxWidth: 2000,
    maxHeight: 2600, 
    quality: 0.9,
    maxSizeKB: 1200,
    useWebP: false, 
  });
}

export async function compressForProfile(file) {
  return compressImage(file, {
    maxWidth: 400,
    maxHeight: 400,
    quality: 0.85,
    maxSizeKB: 120,
    useWebP: true,
  });
}

export async function compressForHD(file) {
  return compressImage(file, {
    maxWidth: 4096, 
    maxHeight: 4096,
    quality: 0.95, 
    maxSizeKB: 5000, 
    useWebP: false, 
  });
}

export default compressImage;
