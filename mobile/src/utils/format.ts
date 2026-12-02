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

export function formatTime12h(value?: string | Date | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return '—';
  return `${formatDate(value)}, ${formatTime12h(value)}`;
}

export function formatChainagePart(value: number): string {
  if (!Number.isFinite(value)) return '00+000';
  const totalMeters = value >= 1000 ? Math.round(value) : Math.round(value * 1000);
  const km = Math.floor(totalMeters / 1000);
  const meters = totalMeters % 1000;
  return `${String(km).padStart(2, '0')}+${String(meters).padStart(3, '0')}`;
}

export function formatChainageRange(from: number, to: number): string {
  return `CH ${formatChainagePart(from)} to ${formatChainagePart(to)}`;
}
