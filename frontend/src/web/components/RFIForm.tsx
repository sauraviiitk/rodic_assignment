import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '@/config/api';
import {
  ENGINEER_DIRECTORY,
  LAYER_OPTIONS,
  PACKAGE_OPTIONS,
  PROJECT_OPTIONS,
} from '@/config/constants';
import { formatChainageNumber } from '@/utils/format';
import { validateChainagePair } from '@/utils/validate';
import { PhotoUploader } from './PhotoUploader';
import type { CreateRFIPayload, RFI, RFILayer, RFIPhoto } from '@/types';

interface RFIFormProps {
  mode: 'create' | 'edit';
  initialRFI?: RFI | null;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSaveDraft: (payload: CreateRFIPayload, photos: RFIPhoto[]) => Promise<void>;
  onSubmitRFI: (payload: CreateRFIPayload, photos: RFIPhoto[]) => Promise<void>;
}

export const RFIForm: React.FC<RFIFormProps> = ({
  mode,
  initialRFI,
  isSubmitting = false,
  errorMessage,
  onSaveDraft,
  onSubmitRFI,
}) => {
  const [project, setProject] = useState<string>(PROJECT_OPTIONS[0].id);
  const [pkg, setPkg] = useState<string>(initialRFI?.package || PACKAGE_OPTIONS[1].value);
  const [layer, setLayer] = useState<RFILayer>(initialRFI?.layer || 'GSB');
  const [chainageFrom, setChainageFrom] = useState<string>(
    initialRFI ? formatChainageNumber(initialRFI.chainageFrom) : 'CH 15+250'
  );
  const [chainageTo, setChainageTo] = useState<string>(
    initialRFI ? formatChainageNumber(initialRFI.chainageTo) : 'CH 15+500'
  );
  const [locationText, setLocationText] = useState<string>(
    initialRFI?.location || 'LHS Main Carriageway — 250m Stretch near Minor Bridge #4'
  );
  const [description, setDescription] = useState<string>(
    initialRFI?.description ||
      'Granular Sub-Base (GSB) Grading-I laid, watered, and compacted with 10T vibratory roller to 200mm compacted thickness. Ready for field dry density (FDD) and level verification.'
  );
  const initialEngineer = ENGINEER_DIRECTORY.find(
    (engineer) =>
      engineer.id === initialRFI?.assignedEngineerEmail ||
      engineer.name === initialRFI?.assignedEngineerName
  );
  const [engineerId, setEngineerId] = useState<string>(
    initialEngineer?.id || ENGINEER_DIRECTORY[0].id
  );
  const [photos, setPhotos] = useState<RFIPhoto[]>(initialRFI?.photos ?? []);

  const [fromError, setFromError] = useState<string | null>(null);
  const [toError, setToError] = useState<string | null>(null);
  const [descError, setDescError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<CreateRFIPayload | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const selectedEngineer = useMemo(
    () => ENGINEER_DIRECTORY.find((e) => e.id === engineerId) ?? ENGINEER_DIRECTORY[0],
    [engineerId]
  );

  const rfiTag = initialRFI?.displayId || 'RFI-2026-0420';

  const buildValidatedPayload = (): CreateRFIPayload | null => {
    const chainageCheck = validateChainagePair(chainageFrom, chainageTo);
    setFromError(chainageCheck.fromError ?? null);
    setToError(chainageCheck.toError ?? null);

    if (!description.trim()) {
      setDescError('Work description and readiness notes are required.');
    } else {
      setDescError(null);
    }

    if (!chainageCheck.valid || !description.trim()) {
      return null;
    }

    return {
      package: pkg,
      chainageFrom: chainageCheck.fromNum!,
      chainageTo: chainageCheck.toNum!,
      layer,
      description: description.trim(),
      assignedEngineer: selectedEngineer.id,
      location: locationText.trim(),
    };
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildValidatedPayload();
    if (!payload) return;
    setPendingPayload(payload);
    setShowConfirmModal(true);
  };

  const handleSaveDraftClick = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    setActionError(null);
    try {
      await onSaveDraft(payload, photos);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to save this RFI.'));
    }
  };

  const handleConfirmSubmit = async () => {
    if (!pendingPayload) return;
    setShowConfirmModal(false);
    setActionError(null);
    try {
      await onSubmitRFI(pendingPayload, photos);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to submit this RFI.'));
    }
  };

  return (
    <>
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-2xl" noValidate>
        {(actionError || errorMessage) && (
          <div
            role="alert"
            className="rounded-md bg-error-bg border border-error px-lg py-md text-on-error-bg font-body text-body-sm flex items-center gap-sm"
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              error
            </span>
            <span>{actionError || errorMessage}</span>
          </div>
        )}

        {/* Section 1: General Information */}
        <section className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-xl">
          <header className="pb-md border-b border-border flex items-center gap-sm">
            <span className="w-7 h-7 rounded bg-light-blue text-primary font-label text-label-md flex items-center justify-center">
              1
            </span>
            <div>
              <h2 className="font-title text-title-lg text-on-surface">General Information</h2>
              <p className="font-body text-body-sm text-secondary-text">
                Specify project package, structural layer, and exact chainage limits.
              </p>
            </div>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-xl">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">RFI ID</span>
              <input
                type="text"
                readOnly
                value={rfiTag}
                className="w-full rounded border-border bg-surface-subtle text-primary font-mono text-mono-md px-md py-sm cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Project <span className="text-on-error-bg">*</span>
              </span>
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {PROJECT_OPTIONS.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.fullName}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Package Number <span className="text-on-error-bg">*</span>
              </span>
              <select
                value={pkg}
                onChange={(e) => setPkg(e.target.value)}
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {PACKAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Layer Selection <span className="text-on-error-bg">*</span>
              </span>
              <select
                value={layer}
                onChange={(e) => setLayer(e.target.value as RFILayer)}
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {LAYER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Chainage From <span className="text-on-error-bg">*</span>
              </span>
              <input
                type="text"
                required
                value={chainageFrom}
                onChange={(e) => setChainageFrom(e.target.value)}
                placeholder="CH 15+250"
                className="w-full rounded border-border bg-surface text-on-surface font-mono text-mono-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
              {fromError && (
                <span className="font-body text-body-sm text-on-error-bg" role="alert">
                  {fromError}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Chainage To <span className="text-on-error-bg">*</span>
              </span>
              <input
                type="text"
                required
                value={chainageTo}
                onChange={(e) => setChainageTo(e.target.value)}
                placeholder="CH 15+500"
                className="w-full rounded border-border bg-surface text-on-surface font-mono text-mono-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
              {toError && (
                <span className="font-body text-body-sm text-on-error-bg" role="alert">
                  {toError}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-xs md:col-span-2">
              <span className="font-label text-label-md text-on-surface">
                Inspection Location <span className="text-on-error-bg">*</span>
              </span>
              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="LHS Main Carriageway — 250m Stretch near Minor Bridge #4"
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>

            <label className="flex flex-col gap-xs md:col-span-2">
              <span className="font-label text-label-md text-on-surface">
                Work Description &amp; Readiness Notes <span className="text-on-error-bg">*</span>
              </span>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
              {descError && (
                <span className="font-body text-body-sm text-on-error-bg" role="alert">
                  {descError}
                </span>
              )}
            </label>
          </div>
        </section>

        {/* Section 2: Engineer Assignment */}
        <section className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-xl">
          <header className="pb-md border-b border-border flex items-center gap-sm">
            <span className="w-7 h-7 rounded bg-light-blue text-primary font-label text-label-md flex items-center justify-center">
              2
            </span>
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Engineer Assignment</h2>
              <p className="font-body text-body-sm text-secondary-text">
                Assign a Rodic Consultants site engineer for inspection.
              </p>
            </div>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-xl items-start">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Select Assigned Engineer <span className="text-on-error-bg">*</span>
              </span>
              <select
                value={engineerId}
                onChange={(e) => setEngineerId(e.target.value)}
                className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {ENGINEER_DIRECTORY.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name} — {eng.role.split('·')[0].trim()}
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-md bg-light-blue border border-border p-lg flex items-start gap-md">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  badge
                </span>
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-sm">
                  <p className="font-title text-title-md text-on-surface">{selectedEngineer.name}</p>
                  <span className="font-mono text-mono-sm text-primary bg-surface px-sm py-0.5 rounded border border-border">
                    {selectedEngineer.code}
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-light-blue mt-xs">
                  {selectedEngineer.role}
                </p>
                <p className="font-body text-label-sm text-secondary-text mt-xs">
                  48-hour SLA clock starts immediately upon RFI submission.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Photo Attachments */}
        <section className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-xl">
          <header className="pb-md border-b border-border flex items-center gap-sm">
            <span className="w-7 h-7 rounded bg-light-blue text-primary font-label text-label-md flex items-center justify-center">
              3
            </span>
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Photo Attachments</h2>
              <p className="font-body text-body-sm text-secondary-text">
                Upload geo-tagged site readiness photographs (JPG, PNG up to 10 MB each).
              </p>
            </div>
          </header>

          <PhotoUploader photos={photos} onChange={setPhotos} />
        </section>

        {/* Section 4: Form Actions */}
        <section className="bg-surface border border-border rounded-md p-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-md">
          <Link
            to="/rfis"
            className="px-lg py-md rounded text-secondary hover:bg-light-blue font-label text-label-lg transition-colors duration-state-change"
          >
            Cancel
          </Link>
          <div className="flex flex-wrap items-center gap-md">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleSaveDraftClick()}
              className="px-xl py-md rounded border border-border-strong bg-surface hover:bg-light-blue text-primary font-label text-label-lg transition-colors duration-state-change disabled:opacity-60"
            >
              {mode === 'edit' ? 'Save Changes' : 'Save as Draft'}
            </button>
            {(!initialRFI || initialRFI.status === 'Draft') && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-sm px-2xl py-md rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-lg shadow-sm transition-colors duration-state-change disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
                <span>Submit RFI</span>
              </button>
            )}
          </div>
        </section>
      </form>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-deep-navy/50 flex items-center justify-center p-lg"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="bg-surface border border-border rounded-lg max-w-md w-full p-2xl shadow-xl flex flex-col gap-lg">
            <div className="flex items-start gap-md">
              <span className="w-10 h-10 rounded-full bg-light-blue text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  assignment_turned_in
                </span>
              </span>
              <div>
                <h3 id="confirm-title" className="font-title text-title-lg text-on-surface">
                  Confirm RFI Submission
                </h3>
                <p className="font-body text-body-sm text-secondary-text mt-xs">
                  Submitting <strong className="font-mono text-primary">{rfiTag}</strong> will
                  notify <strong className="text-on-surface">{selectedEngineer.name}</strong> and
                  start the 48-hour inspection SLA.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-sm pt-md border-t border-border">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-lg py-sm rounded border border-border bg-surface hover:bg-light-blue text-on-surface font-label text-label-md"
              >
                Review Again
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmSubmit()}
                className="px-xl py-sm rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-md"
              >
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
