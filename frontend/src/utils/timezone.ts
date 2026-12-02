export function getLocalTimezoneOffsetMinutes(): number {
  return -new Date().getTimezoneOffset();
}

export function toIsoStringSafe(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}
