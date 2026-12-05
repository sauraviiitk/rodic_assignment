import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { LOW_STORAGE_THRESHOLD_MB } from '@/config/constants';
import { processAndSaveLocalPhoto } from '@/services/photoService';
import type { LocalPhoto } from '@/types';

async function warnIfStorageIsLow(): Promise<void> {
  try {
    const freeBytes = await FileSystem.getFreeDiskStorageAsync();
    if (freeBytes < LOW_STORAGE_THRESHOLD_MB * 1024 * 1024) {
      Alert.alert(
        'Low device storage',
        'Free up storage before capturing more photos. Saved inspections and pending uploads are kept.'
      );
    }
  } catch (error) {
    console.warn('Unable to check free storage before capturing a photo', error);
  }
}

export function useCamera(rfiId: string, inspectionId: string) {
  const [isCapturing, setIsCapturing] = useState(false);

  const takePhoto = useCallback(async (): Promise<LocalPhoto | null> => {
    setIsCapturing(true);
    try {
      await warnIfStorageIsLow();
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Camera Permission Required',
          'Enable Camera access in Settings to capture site inspection photos.'
        );
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets[0]) return null;
      const asset = result.assets[0];
      return await processAndSaveLocalPhoto(
        asset.uri,
        rfiId,
        inspectionId,
        asset.width,
        asset.height
      );
    } catch (error) {
      Alert.alert(
        'Photo not saved',
        error instanceof Error ? error.message : 'Unable to resize and save the photo.'
      );
      return null;
    } finally {
      setIsCapturing(false);
    }
  }, [rfiId, inspectionId]);

  const pickFromGallery = useCallback(async (): Promise<LocalPhoto | null> => {
    setIsCapturing(true);
    try {
      await warnIfStorageIsLow();
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Photo Library Permission Required',
          'Enable Photo Library access to attach site evidence.'
        );
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });

      if (result.canceled || !result.assets[0]) return null;
      const asset = result.assets[0];
      return await processAndSaveLocalPhoto(
        asset.uri,
        rfiId,
        inspectionId,
        asset.width,
        asset.height
      );
    } catch (error) {
      Alert.alert(
        'Photo not saved',
        error instanceof Error ? error.message : 'Unable to resize and save the photo.'
      );
      return null;
    } finally {
      setIsCapturing(false);
    }
  }, [rfiId, inspectionId]);

  return { isCapturing, takePhoto, pickFromGallery };
}
