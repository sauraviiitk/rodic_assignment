const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(value?: string | Date | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateTimeIST(value?: string | Date | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  const formattedDate = formatDate(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formattedDate}, ${hours}:${minutes} IST`;
}

export function formatChainageNumber(value: number): string {
  if (!Number.isFinite(value)) return 'CH 00+000';
  // Support both kilometer floats (e.g. 14.25 -> CH 14+250) and integer meters (e.g. 14250 -> CH 14+250)
  const totalMeters = value >= 1000 ? Math.round(value) : Math.round(value * 1000);
  const km = Math.floor(totalMeters / 1000);
  const meters = totalMeters % 1000;
  return `CH ${String(km).padStart(2, '0')}+${String(meters).padStart(3, '0')}`;
}

export function formatChainageRange(from: number, to: number): string {
  const fromFormatted = formatChainageNumber(from);
  const toFormatted = formatChainageNumber(to).replace(/^CH\s*/, '');
  return `${fromFormatted} – ${toFormatted}`;
}

export function parseChainageInput(input: string): number | null {
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) return null;

  const chMatch = trimmed.match(/^(?:CH\s*)?(\d+)\+(\d{1,3})$/);
  if (chMatch) {
    const km = Number(chMatch[1]);
    const m = Number(chMatch[2].padEnd(3, '0'));
    return Number((km + m / 1000).toFixed(3));
  }

  const numeric = Number(trimmed.replace(/^CH\s*/, ''));
  if (Number.isFinite(numeric) && numeric >= 0) {
    return numeric;
  }
  return null;
}

export function formatRFIDisplayId(rfi: { _id: string; displayId?: string }): string {
  if (rfi.displayId) return rfi.displayId;
  const suffix = rfi._id.slice(-4).toUpperCase();
  return `RFI-2026-${suffix}`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}
