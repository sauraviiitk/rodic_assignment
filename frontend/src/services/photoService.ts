import { MAX_PHOTO_DIMENSION, PHOTO_JPEG_QUALITY } from '@/config/constants';
import type { RFIPhoto } from '@/types';

export function generatePhotoUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `photo_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `photo_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Resizes an image file in the browser so the longest side is at most 1920px (80% JPEG),
 * matching the FRONTEND_PLAN photo upload specification.
 */
export async function resizeAndPreparePhoto(file: File): Promise<RFIPhoto> {
  const id = generatePhotoUuid();

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));
    reader.readAsDataURL(file);
  });

  const dimensions = await new Promise<{ width: number; height: number; resizedUrl: string; bytes: number }>(
    (resolve) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_PHOTO_DIMENSION || height > MAX_PHOTO_DIMENSION) {
          const scale = MAX_PHOTO_DIMENSION / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const resizedUrl = canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY);
          const approxBytes = Math.round((resizedUrl.length * 3) / 4);
          resolve({ width, height, resizedUrl, bytes: approxBytes });
        } else {
          resolve({ width, height, resizedUrl: dataUrl, bytes: file.size });
        }
      };
      img.onerror = () => {
        resolve({ width: 0, height: 0, resizedUrl: dataUrl, bytes: file.size });
      };
      img.src = dataUrl;
    }
  );

  return {
    id,
    fileName: file.name,
    url: dimensions.resizedUrl,
    capturedAt: new Date().toISOString(),
    size: {
      width: dimensions.width,
      height: dimensions.height,
      bytes: dimensions.bytes,
    },
    uploadStatus: 'pending',
    uploadAttempts: 0,
    cloudinaryPublicId: id,
  };
}
