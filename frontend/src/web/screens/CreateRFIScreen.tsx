import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EDITABLE_STATUSES } from '@/config/constants';
import { useRFI } from '@/hooks/useRFI';
import { formatRFIDisplayId } from '@/utils/format';
import { PortalLayout } from '@/web/components/PortalLayout';
import { RFIForm } from '@/web/components/RFIForm';
import type { CreateRFIPayload, RFIPhoto } from '@/types';

export const CreateRFIScreen: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const {
    currentRFI,
    fetchRFIDetail,
    createRFI,
    updateRFI,
    submitRFI,
    isLoading,
    error,
    clearError,
  } = useRFI();

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    clearError();
    if (isEditMode && id) {
      void fetchRFIDetail(id);
    }
  }, [isEditMode, id, fetchRFIDetail, clearError]);

  const editingRFI = isEditMode && currentRFI?._id === id ? currentRFI : null;
  const isLocked = Boolean(editingRFI && !EDITABLE_STATUSES.includes(editingRFI.status));

  const handleSaveDraft = async (payload: CreateRFIPayload, photos: RFIPhoto[]) => {
    if (isEditMode && id) {
      await updateRFI(
        id,
        {
          package: payload.package,
          chainageFrom: payload.chainageFrom,
          chainageTo: payload.chainageTo,
          layer: payload.layer,
          description: payload.description,
          location: payload.location,
          assignedEngineer: payload.assignedEngineer,
        },
        photos
      );
      setToastMessage(`${formatRFIDisplayId({ _id: id, displayId: editingRFI?.displayId })} updated.`);
      setTimeout(() => navigate(`/rfis/${id}`), 800);
      return;
    }

    const created = await createRFI(payload, { submitImmediately: false, photos });
    setToastMessage(`${formatRFIDisplayId(created)} saved as Draft.`);
    setTimeout(() => navigate(`/rfis/${created._id}`), 800);
  };

  const handleSubmitRFI = async (payload: CreateRFIPayload, photos: RFIPhoto[]) => {
    if (isEditMode && id) {
      await updateRFI(
        id,
        {
          package: payload.package,
          chainageFrom: payload.chainageFrom,
          chainageTo: payload.chainageTo,
          layer: payload.layer,
          description: payload.description,
          location: payload.location,
          assignedEngineer: payload.assignedEngineer,
        },
        photos
      );
      const submitted = await submitRFI(id);
      setToastMessage(`${formatRFIDisplayId(submitted)} submitted successfully.`);
      setTimeout(() => navigate(`/rfis/${submitted._id}`), 800);
      return;
    }

    const created = await createRFI(payload, { submitImmediately: true, photos });
    setToastMessage(`${formatRFIDisplayId(created)} submitted successfully.`);
    setTimeout(() => navigate(`/rfis/${created._id}`), 800);
  };

  return (
    <PortalLayout
      breadcrumb={['RFIs', isEditMode ? 'Edit RFI' : 'Create New RFI']}
      subtitle={isEditMode ? 'Update Site Inspection Request' : 'New Site Inspection Request'}
    >
      <div className="max-w-[1100px] w-full mx-auto flex flex-col gap-2xl">
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">
              {isEditMode ? 'Edit Inspection Request' : 'Create Inspection Request'}
            </h1>
            <p className="font-body text-body-md text-secondary-text mt-xs">
              {isEditMode
                ? 'Modify package, chainage, layer, or readiness notes before inspection starts.'
                : 'Submit a new request for site inspection.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-blue text-on-light-blue font-mono text-mono-md self-start sm:self-auto">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              tag
            </span>
            {editingRFI ? formatRFIDisplayId(editingRFI) : 'RFI-2026-0420 (Auto-Generated)'}
          </span>
        </section>

        {isLocked ? (
          <div
            role="alert"
            className="rounded-md bg-error-bg border border-error p-2xl text-on-error-bg flex items-center gap-md"
          >
            <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">
              lock
            </span>
            <div>
              <p className="font-title text-title-md">Editing Locked</p>
              <p className="font-body text-body-sm mt-xs">
                This RFI can no longer be edited because the inspection process has started.
              </p>
            </div>
          </div>
        ) : (
          <RFIForm
            key={editingRFI?._id || 'new'}
            mode={isEditMode ? 'edit' : 'create'}
            initialRFI={editingRFI}
            isSubmitting={isLoading}
            errorMessage={error}
            onSaveDraft={handleSaveDraft}
            onSubmitRFI={handleSubmitRFI}
          />
        )}
      </div>

      {/* Success Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-2xl right-2xl z-50 bg-primary text-on-primary px-xl py-md rounded-md shadow-lg flex items-center gap-md"
        >
          <span className="material-symbols-outlined text-[20px] text-accent" aria-hidden="true">
            check_circle
          </span>
          <span className="font-label text-label-md">{toastMessage}</span>
        </div>
      )}
    </PortalLayout>
  );
};
