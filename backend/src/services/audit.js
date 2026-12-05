function plain(value) {
  if (value && typeof value.toObject === 'function') return value.toObject();
  return value;
}

function isSameValue(left, right) {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function actionForField(field, previousValue, nextValue) {
  if (field === 'status') return 'status_change';
  if (field === 'inspectionNotes') return 'inspection_notes';
  if (field === 'photos') return 'photo_add';
  if (field === 'suspiciousClock' && nextValue) return 'flag_phone_clock';
  if (field === 'lateSync' && nextValue) return 'flag_late_sync';
  return 'update';
}

exports.recordFieldChanges = async (document, changedBy, previous, fields) => {
  const before = plain(previous);
  const after = plain(document);
  for (const field of new Set(fields)) {
    const oldValue = before[field] ?? null;
    const newValue = after[field] ?? null;
    if (isSameValue(oldValue, newValue)) continue;
    await document.addAuditEntry(
      actionForField(field, oldValue, newValue),
      changedBy,
      oldValue,
      newValue,
      field
    );
  }
};
