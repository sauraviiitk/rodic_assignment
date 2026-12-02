import React, { useRef, useState } from 'react';
import { MAX_PHOTO_SIZE_MB } from '@/config/constants';
import { resizeAndPreparePhoto } from '@/services/photoService';
import { formatBytes } from '@/utils/format';
import type { RFIPhoto } from '@/types';

interface PhotoUploaderProps {
  photos: RFIPhoto[];
  onChange: (photos: RFIPhoto[]) => void;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({ photos, onChange }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setProcessing(true);

    try {
      const prepared: RFIPhoto[] = [];
      for (const file of Array.from(fileList)) {
        if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
          setError('Only JPG and PNG site photos are supported.');
          continue;
        }
        if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
          setError(`File ${file.name} exceeds the ${MAX_PHOTO_SIZE_MB} MB limit.`);
          continue;
        }
        const photo = await resizeAndPreparePhoto(file);
        prepared.push(photo);
      }
      if (prepared.length > 0) {
        onChange([...photos, ...prepared]);
      }
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removePhoto = (id: string) => {
    onChange(photos.filter((p) => p.id !== id));
  };

  return (
    <div className="flex flex-col gap-xl">
      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-md p-2xl text-center flex flex-col items-center gap-md transition-colors duration-state-change ${
          isDragging
            ? 'border-primary bg-light-blue'
            : 'border-border-strong bg-surface-subtle'
        }`}
      >
        <span className="w-12 h-12 rounded-full bg-light-blue text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
            cloud_upload
          </span>
        </span>
        <div>
          <p className="font-title text-title-md text-on-surface">
            {processing
              ? 'Resizing site photos to 1920px...'
              : 'Drag and drop site inspection photos here'}
          </p>
          <p className="font-body text-body-sm text-secondary-text mt-xs">
            Auto-resized to 1920px max (80% JPEG) · Supports JPG or PNG up to {MAX_PHOTO_SIZE_MB} MB
          </p>
        </div>
        <label className="inline-flex items-center gap-sm px-lg py-sm rounded border border-border-strong bg-surface hover:bg-light-blue text-primary font-label text-label-md cursor-pointer transition-colors duration-state-change">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            folder_open
          </span>
          <span>Browse Files</span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png"
            onChange={(e) => void handleFiles(e.target.files)}
            className="sr-only"
          />
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded bg-error-bg border border-error px-md py-sm text-on-error-bg font-body text-body-sm flex items-center gap-sm"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            error
          </span>
          <span>{error}</span>
        </div>
      )}

      {/* Attached Photo Previews */}
      {photos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-lg">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="border border-border rounded-md p-md bg-surface flex items-center gap-md"
            >
              {photo.url ? (
                <img
                  src={photo.url}
                  alt={photo.fileName || photo.id}
                  className="w-20 h-16 rounded object-cover shrink-0 border border-border"
                />
              ) : (
                <div className="w-20 h-16 rounded bg-surface-subtle border border-border flex items-center justify-center shrink-0 text-muted-text">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    image
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-label text-label-md text-on-surface truncate">
                  {photo.fileName || `${photo.id}.jpg`}
                </p>
                <p className="font-mono text-mono-sm text-secondary-text tabular-nums">
                  {formatBytes(photo.size?.bytes)}
                  {photo.size?.width ? ` · ${photo.size.width}×${photo.size.height}` : ''}
                </p>
                <div className="mt-xs flex items-center gap-sm">
                  <div className="flex-1 h-1.5 rounded-full bg-success-bg overflow-hidden">
                    <div className="h-full w-full bg-success rounded-full" />
                  </div>
                  <span className="font-label text-label-sm text-on-success-bg">Ready</span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => removePhoto(photo.id)}
                className="w-8 h-8 rounded hover:bg-error-bg text-muted-text hover:text-on-error-bg flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
