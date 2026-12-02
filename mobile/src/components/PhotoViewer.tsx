import { MaterialIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MOBILE_THEME } from '@/config/theme';
import type { LocalPhoto } from '@/types';
import { formatTime12h } from '@/utils/format';

interface PhotoViewerProps {
  photos: LocalPhoto[];
  editable?: boolean;
  onRemove?: (id: string) => void;
}

export const PhotoViewer: React.FC<PhotoViewerProps> = ({
  photos,
  editable = false,
  onRemove,
}) => {
  const [selected, setSelected] = useState<LocalPhoto | null>(null);

  return (
    <>
      <View style={styles.grid}>
        {photos.map((photo) => (
          <View key={photo.id} style={styles.item}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setSelected(photo)}
              style={styles.thumbWrap}
            >
              <Image source={{ uri: photo.filePath }} style={styles.thumb} resizeMode="cover" />
              {editable && onRemove && (
                <TouchableOpacity
                  onPress={() => onRemove(photo.id)}
                  accessibilityLabel="Delete photo"
                  style={styles.deleteBtn}
                >
                  <MaterialIcons name="delete" size={16} color={MOBILE_THEME.colors.onPrimary} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
            <View style={styles.meta}>
              <Text style={styles.caption} numberOfLines={1}>
                {photo.fileName || formatTime12h(photo.capturedAt)}
              </Text>
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor:
                      photo.uploadStatus === 'success'
                        ? MOBILE_THEME.colors.successContainer
                        : MOBILE_THEME.colors.warningContainer,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    {
                      color:
                        photo.uploadStatus === 'success'
                          ? MOBILE_THEME.colors.onSuccessContainer
                          : MOBILE_THEME.colors.onWarningContainer,
                    },
                  ]}
                >
                  {photo.uploadStatus === 'success' ? 'Uploaded' : 'Saved locally'}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      <Modal visible={Boolean(selected)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {selected?.fileName || 'Photo Preview'}
            </Text>
            <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
              <MaterialIcons name="close" size={22} color={MOBILE_THEME.colors.onPrimary} />
            </TouchableOpacity>
          </View>
          {selected && (
            <Image
              source={{ uri: selected.filePath }}
              style={styles.fullImage}
              resizeMode="contain"
            />
          )}
          <Text style={styles.modalFooter}>Site Inspection Evidence</Text>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  item: {
    width: '48%',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: MOBILE_THEME.colors.surface,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumb: {
    width: '100%',
    height: 104,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
  },
  deleteBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 9999,
    backgroundColor: 'rgba(6, 46, 91, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    padding: 8,
    gap: 4,
  },
  caption: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 46, 91, 0.95)',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 48,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: MOBILE_THEME.colors.onPrimary,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '70%',
    borderRadius: 10,
  },
  modalFooter: {
    textAlign: 'center',
    color: MOBILE_THEME.colors.lightBlue,
    fontSize: 12,
  },
});
