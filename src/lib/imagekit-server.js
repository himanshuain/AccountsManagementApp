
import { deleteMultipleFromR2, isR2Configured } from "./r2-storage";
import { normalizeToStorageKey, isStorageKey, isDataUrl } from "./image-url";

export function isStorageConfigured() {
  return isR2Configured();
}

function toStorageKey(value) {
  if (!value || typeof value !== "string") return null;

  if (isDataUrl(value)) return null;

  const key = normalizeToStorageKey(value);

  if (key && (key.startsWith("http://") || key.startsWith("https://"))) {
    return null;
  }

  return key;
}

export async function deleteImagesFromStorage(imageValues) {
  const result = { deleted: 0, failed: 0 };

  if (!isR2Configured()) {
    return result;
  }

  const storageKeys = (imageValues || []).map(toStorageKey).filter(key => key !== null);

  if (storageKeys.length === 0) {
    return result;
  }

  console.log(`[Storage] Deleting ${storageKeys.length} images from R2:`, storageKeys);
  return deleteMultipleFromR2(storageKeys);
}

export async function deleteImagesFromImageKit(imageUrls) {
  console.warn("[Storage] deleteImagesFromImageKit is deprecated, use deleteImagesFromStorage");
  return deleteImagesFromStorage(imageUrls);
}

export function collectTransactionImages(transaction) {
  const images = [];

  if (!transaction) return images;

  if (transaction.billImages && Array.isArray(transaction.billImages)) {
    images.push(...transaction.billImages);
  }
  if (transaction.bill_images && Array.isArray(transaction.bill_images)) {
    images.push(...transaction.bill_images);
  }

  if (transaction.payments && Array.isArray(transaction.payments)) {
    transaction.payments.forEach(payment => {
      if (payment.receiptUrl) {
        images.push(payment.receiptUrl);
      }
      if (payment.receipt_url) {
        images.push(payment.receipt_url);
      }
      if (payment.receiptKey) {
        images.push(payment.receiptKey);
      }
      if (payment.receipt_key) {
        images.push(payment.receipt_key);
      }
      if (payment.receiptUrls && Array.isArray(payment.receiptUrls)) {
        images.push(...payment.receiptUrls);
      }
      if (payment.receipt_urls && Array.isArray(payment.receipt_urls)) {
        images.push(...payment.receipt_urls);
      }
    });
  }

  return images.filter(Boolean);
}

export function collectUdharImages(udhar) {
  const images = [];

  if (!udhar) return images;

  if (udhar.khataPhotos && Array.isArray(udhar.khataPhotos)) {
    images.push(...udhar.khataPhotos);
  }
  if (udhar.khata_photos && Array.isArray(udhar.khata_photos)) {
    images.push(...udhar.khata_photos);
  }

  if (udhar.billImage) {
    images.push(udhar.billImage);
  }
  if (udhar.bill_image) {
    images.push(udhar.bill_image);
  }

  if (udhar.payments && Array.isArray(udhar.payments)) {
    udhar.payments.forEach(payment => {
      if (payment.receiptUrl) {
        images.push(payment.receiptUrl);
      }
      if (payment.receipt_url) {
        images.push(payment.receipt_url);
      }
      if (payment.receiptKey) {
        images.push(payment.receiptKey);
      }
      if (payment.receipt_key) {
        images.push(payment.receipt_key);
      }
      if (payment.receiptUrls && Array.isArray(payment.receiptUrls)) {
        images.push(...payment.receiptUrls);
      }
      if (payment.receipt_urls && Array.isArray(payment.receipt_urls)) {
        images.push(...payment.receipt_urls);
      }
    });
  }

  return images.filter(Boolean);
}

export function collectSupplierImages(supplier) {
  const images = [];

  if (!supplier) return images;

  if (supplier.profilePicture) {
    images.push(supplier.profilePicture);
  }
  if (supplier.profile_picture) {
    images.push(supplier.profile_picture);
  }

  if (supplier.logo) {
    images.push(supplier.logo);
  }

  if (supplier.upiQrCode) {
    images.push(supplier.upiQrCode);
  }
  if (supplier.upi_qr_code) {
    images.push(supplier.upi_qr_code);
  }

  if (supplier.photos && Array.isArray(supplier.photos)) {
    images.push(...supplier.photos);
  }

  return images.filter(Boolean);
}

export function collectCustomerImages(customer) {
  const images = [];

  if (!customer) return images;

  if (customer.profilePicture) {
    images.push(customer.profilePicture);
  }
  if (customer.profile_picture) {
    images.push(customer.profile_picture);
  }

  if (customer.khataPhoto) {
    images.push(customer.khataPhoto);
  }
  if (customer.khata_photo) {
    images.push(customer.khata_photo);
  }

  if (customer.khataPhotos && Array.isArray(customer.khataPhotos)) {
    images.push(...customer.khataPhotos);
  }
  if (customer.khata_photos && Array.isArray(customer.khata_photos)) {
    images.push(...customer.khata_photos);
  }

  return images.filter(Boolean);
}

export default {
  isStorageConfigured,
  deleteImagesFromStorage,
  deleteImagesFromImageKit, 
  collectTransactionImages,
  collectUdharImages,
  collectSupplierImages,
  collectCustomerImages,
};
