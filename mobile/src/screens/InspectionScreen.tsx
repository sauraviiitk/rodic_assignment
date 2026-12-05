import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { DecisionPicker } from '@/components/DecisionPicker';
import { GPSStatus } from '@/components/GPSStatus';
import { OfflineBanner } from '@/components/OfflineBanner';
import { PhotoViewer } from '@/components/PhotoViewer';
import { MOBILE_THEME } from '@/config/theme';
import { useCamera } from '@/hooks/useCamera';
import { useLocation } from '@/hooks/useLocation';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthContext';
import { useMobileRFI } from '@/store/MobileRFIContext';
import type { LocalPhoto } from '@/types';
import { formatChainagePart, formatDateTime, formatTime12h } from '@/utils/format';
import { generateInspectionUuid } from '@/utils/uuid';

type Props = NativeStackScreenProps<RootStackParamList, 'InspectionForm'>;

export const InspectionScreen: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { rfis, isOnline, saveOfflineInspection } = useMobileRFI();
  const rfi = rfis.find((item) => item._id === route.params.rfiId);

  const inspectionUuid = useMemo(() => generateInspectionUuid(), []);
  const { gpsState, location, captureLocation } = useLocation(rfi?.gpsLocation);
  const { isCapturing, takePhoto, pickFromGallery } = useCamera(
    route.params.rfiId,
    inspectionUuid
  );

  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [decision, setDecision] = useState<'approve' | 'reject'>('approve');
  const [remarks, setRemarks] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [savedOutboxUuid, setSavedOutboxUuid] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!rfi) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Site Inspection" onBack={() => navigation.goBack()} />
        <View style={styles.centerEmpty}>
          <Text style={styles.emptyText}>RFI not found.</Text>
        </View>
      </View>
    );
  }

  const handleTakePhoto = async () => {
    const photo = await takePhoto();
    if (photo) {
      setPhotos((prev) => (prev.some((p) => p.id === photo.id) ? prev : [...prev, photo]));
    }
  };

  const handleFromGallery = async () => {
    const photo = await pickFromGallery();
    if (photo) {
      setPhotos((prev) => (prev.some((p) => p.id === photo.id) ? prev : [...prev, photo]));
    }
  };

  const handleOpenSaveModal = () => {
    if (decision === 'reject' && !remarks.trim()) {
      Alert.alert(
        'Rejection Reason Required',
        'Please specify the defect and corrective action required before saving a rejection.'
      );
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmSave = async () => {
    setShowConfirmModal(false);
    setIsSaving(true);
    try {
      const saved = await saveOfflineInspection({
        rfiId: rfi._id,
        inspectionUuid,
        decision,
        reason: remarks.trim() || undefined,
        notes: notes.trim(),
        gpsLocation: location,
        photos,
      });
      setSavedOutboxUuid(saved.inspectionUuid);
    } catch (error) {
      Alert.alert(
        'Inspection not saved',
        error instanceof Error
          ? error.message
          : 'Unable to save inspection data to this device. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Site Inspection"
        subtitle={`${rfi.displayId} • In Progress`}
        onBack={() => navigation.goBack()}
      />

      {!isOnline && (
        <OfflineBanner message="Working offline. Inspection data and photos are saved locally on this device until connectivity returns." />
      )}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* SECTION A: INSPECTION DETAILS */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>A. Inspection Details</Text>
            <View style={styles.startedPill}>
              <Text style={styles.startedText}>Started {formatTime12h(new Date())}</Text>
            </View>
          </View>

          <View style={styles.detailsGrid}>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>RFI ID</Text>
              <Text style={styles.ddMonoPrimary}>{rfi.displayId}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Engineer</Text>
              <Text style={styles.ddBold}>{user?.name || 'Signed-in engineer'}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Package</Text>
              <Text style={styles.dd}>{rfi.package}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Layer</Text>
              <Text style={styles.dd}>{rfi.layer}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Chainage</Text>
              <Text style={styles.ddMono}>
                {formatChainagePart(rfi.chainageFrom)} to {formatChainagePart(rfi.chainageTo)}
              </Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Date &amp; Time</Text>
              <Text style={styles.dd}>{formatDateTime(new Date())}</Text>
            </View>
          </View>
        </View>

        {/* SECTION B: GPS LOCATION */}
        <GPSStatus
          gpsState={gpsState}
          location={location}
          onCapture={() => void captureLocation()}
        />

        {/* SECTION C: INSPECTION NOTES */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>C. Inspection Notes</Text>
            <Text style={styles.autoSavedText}>Auto-saved locally</Text>
          </View>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={500}
            numberOfLines={4}
            placeholder="Enter your site inspection observations..."
            placeholderTextColor={MOBILE_THEME.colors.secondaryText}
            style={styles.notesInput}
          />
          <View style={styles.rowBetween}>
            <Text style={styles.dt}>Stored in local draft state</Text>
            <Text style={styles.ddMono}>{notes.length} / 500</Text>
          </View>
        </View>

        {/* SECTION D: PHOTO EVIDENCE */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>D. Photo Evidence</Text>
            <Text style={styles.photoCount}>
              {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'}
            </Text>
          </View>

          <View style={styles.photoButtonsRow}>
            <TouchableOpacity
              onPress={() => void handleTakePhoto()}
              disabled={isCapturing}
              style={styles.cameraBtn}
            >
              <MaterialIcons name="photo-camera" size={20} color={MOBILE_THEME.colors.onPrimary} />
              <Text style={styles.cameraBtnText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => void handleFromGallery()}
              disabled={isCapturing}
              style={styles.galleryBtn}
            >
              <MaterialIcons name="photo-library" size={20} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.galleryBtnText}>From Gallery</Text>
            </TouchableOpacity>
          </View>

          {photos.length > 0 && (
            <PhotoViewer
              photos={photos}
              editable
              onRemove={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
            />
          )}
        </View>

        {/* SECTION E: INSPECTION DECISION */}
        <DecisionPicker
          decision={decision}
          remarks={remarks}
          onChangeDecision={setDecision}
          onChangeRemarks={setRemarks}
        />

        {/* SECTION F: SAVE INSPECTION */}
        <TouchableOpacity
          onPress={handleOpenSaveModal}
          disabled={isSaving || Boolean(savedOutboxUuid)}
          style={styles.saveBtn}
          activeOpacity={0.85}
        >
          <MaterialIcons name="save" size={22} color={MOBILE_THEME.colors.onAccentOrange} />
          <Text style={styles.saveBtnText}>Save Inspection</Text>
        </TouchableOpacity>

        {/* Local Save Confirmation Banner */}
        {savedOutboxUuid && (
          <View style={styles.savedBanner}>
            <MaterialIcons
              name="offline-pin"
              size={24}
              color={MOBILE_THEME.colors.onSuccessContainer}
            />
            <View style={styles.savedTextWrap}>
              <Text style={styles.savedTitle}>Inspection saved successfully on this device.</Text>
              <Text style={styles.savedSub}>
                Waiting for synchronization. Added to your offline pending sync queue (ID:{' '}
                {savedOutboxUuid}).
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('MainTabs', { screen: 'SyncTab' })}
              >
                <Text style={styles.syncCenterLink}>View in Sync Center</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Confirmation Dialog Modal */}
      <Modal visible={showConfirmModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <MaterialIcons name="help" size={24} color={MOBILE_THEME.colors.primary} />
              <View style={styles.modalTextWrap}>
                <Text style={styles.modalTitle}>Save Inspection Locally?</Text>
                <Text style={styles.modalBody}>
                  Are you sure you want to save this inspection? It will be stored on your device
                  and queued for synchronization.
                </Text>
              </View>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setShowConfirmModal(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleConfirmSave()}
                disabled={isSaving}
                style={styles.modalConfirmBtn}
              >
                <Text style={styles.modalConfirmText}>
                  {isSaving ? 'Saving...' : 'Confirm Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.background,
  },
  centerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: MOBILE_THEME.colors.secondaryText,
  },
  scroll: { flex: 1 },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  startedPill: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  startedText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  halfCol: {
    width: '47%',
  },
  dt: {
    fontSize: 11,
    color: MOBILE_THEME.colors.secondaryText,
  },
  dd: {
    fontSize: 13,
    color: MOBILE_THEME.colors.onSurface,
    marginTop: 2,
  },
  ddBold: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
    marginTop: 2,
  },
  ddMono: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: MOBILE_THEME.colors.onSurface,
    marginTop: 2,
  },
  ddMonoPrimary: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
    marginTop: 2,
  },
  autoSavedText: {
    fontSize: 12,
    fontWeight: '500',
    color: MOBILE_THEME.colors.onSuccessContainer,
  },
  notesInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: MOBILE_THEME.colors.onSurface,
    textAlignVertical: 'top',
  },
  photoCount: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cameraBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cameraBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onPrimary,
  },
  galleryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  galleryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  saveBtn: {
    minHeight: 52,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
  savedBanner: {
    backgroundColor: MOBILE_THEME.colors.successContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.success,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  savedTextWrap: {
    flex: 1,
    gap: 4,
  },
  savedTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSuccessContainer,
  },
  savedSub: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onSuccessContainer,
    lineHeight: 17,
  },
  syncCenterLink: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
    textDecorationLine: 'underline',
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 46, 91, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 20,
    gap: 16,
  },
  modalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  modalTextWrap: {
    flex: 1,
    gap: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  modalBody: {
    fontSize: 13,
    color: MOBILE_THEME.colors.secondaryText,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
});
