import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import api from '@/config/api';
import {
  MAX_PHOTO_DIMENSION,
  MOBILE_ENDPOINTS,
  PHOTO_JPEG_QUALITY,
} from '@/config/constants';
import { generatePhotoUuid } from '@/utils/uuid';
import type { LocalPhoto } from '@/types';

const PHOTO_DIR = `${FileSystem.documentDirectory ?? ''}rodic_photos/`;

async function ensurePhotoDir(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  const info = await FileSystem.getInfoAsync(PHOTO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true });
  }
}

/**
 * Resizes a captured image to max 1920px (80% JPEG) and persists locally
 * with a stable UUID for duplicate-safe upload.
 */
export async function processAndSaveLocalPhoto(
  sourceUri: string,
  rfiId: string,
  inspectionId: string,
  originalWidth?: number,
  originalHeight?: number
): Promise<LocalPhoto> {
  const photoId = generatePhotoUuid();
  const fileName = `${photoId}.jpg`;
  const actions: ImageManipulator.Action[] = [];

  if (originalWidth && originalHeight) {
    if (originalWidth >= originalHeight && originalWidth > MAX_PHOTO_DIMENSION) {
      actions.push({ resize: { width: MAX_PHOTO_DIMENSION } });
    } else if (originalHeight > originalWidth && originalHeight > MAX_PHOTO_DIMENSION) {
      actions.push({ resize: { height: MAX_PHOTO_DIMENSION } });
    }
  } else {
    actions.push({ resize: { width: MAX_PHOTO_DIMENSION } });
  }

  let savedUri = sourceUri;
  let finalWidth = originalWidth;
  let finalHeight = originalHeight;
  let sizeBytes = 0;

  try {
    const manipulated = await ImageManipulator.manipulateAsync(sourceUri, actions, {
      compress: PHOTO_JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    finalWidth = manipulated.width;
    finalHeight = manipulated.height;

    await ensurePhotoDir();
    if (FileSystem.documentDirectory) {
      const targetPath = `${PHOTO_DIR}${fileName}`;
      await FileSystem.copyAsync({ from: manipulated.uri, to: targetPath });
      savedUri = targetPath;
      const info = await FileSystem.getInfoAsync(targetPath);
      if (info.exists && 'size' in info && typeof info.size === 'number') {
        sizeBytes = info.size;
      }
    } else {
      savedUri = manipulated.uri;
    }
  } catch {
    // Keep sourceUri if manipulator unavailable in web preview
  }

  return {
    id: photoId,
    inspectionId,
    rfiId,
    filePath: savedUri,
    fileName,
    capturedAt: new Date().toISOString(),
    sizeBytes,
    width: finalWidth,
    height: finalHeight,
    uploadStatus: 'pending',
    uploadAttempts: 0,
    cloudinaryPublicId: photoId,
  };
}

export async function uploadPhotoToServer(
  photo: LocalPhoto
): Promise<{ url: string; serverVersion: number }> {
  const formData = new FormData();
  formData.append('photoId', photo.id);
  formData.append('photo', {
    uri: photo.filePath,
    name: photo.fileName,
    type: 'image/jpeg',
  } as unknown as Blob);

  const response = await api.post<{
    status: string;
    data: { photo: { url?: string }; rfiVersion: number };
  }>(MOBILE_ENDPOINTS.RFI_PHOTOS(photo.rfiId), formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return {
    url: response.data.data.photo.url || photo.filePath,
    serverVersion: response.data.data.rfiVersion,
  };
}
