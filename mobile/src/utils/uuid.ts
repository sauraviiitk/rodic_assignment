export function generateInspectionUuid(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `insp_${Date.now()}_${rand}`;
}

export function generatePhotoUuid(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `photo_${Date.now()}_${rand}`;
}

export function generateOutboxId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `outbox_${Date.now()}_${rand}`;
}
