import {
  CLOCK_OFFSET_THRESHOLD_MIN,
  LATE_SYNC_THRESHOLD_HOURS,
  SLA_HOURS,
} from '@/config/constants';

export function calculateWorkingDays(
  start: Date | string,
  end: Date | string,
  holidays: string[] = []
): number {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    return 0;
  }

  const holidaySet = new Set(holidays);
  const cursor = new Date(startDate);
  cursor.setHours(0, 0, 0, 0);

  const target = new Date(endDate);
  target.setHours(0, 0, 0, 0);

  let days = 0;
  while (cursor < target) {
    cursor.setDate(cursor.getDate() + 1);
    const isoDay = cursor.toISOString().slice(0, 10);
    if (cursor.getDay() !== 0 && !holidaySet.has(isoDay)) {
      days += 1;
    }
  }
  return days;
}

export function checkClockValidity(
  phoneTime: string | Date,
  serverReceiveTime: string | Date,
  clockOffsetMinutes?: number
): { suspiciousClock: boolean; lateSync: boolean; syncDelayHours: number } {
  const phoneMs = new Date(phoneTime).getTime();
  const serverMs = new Date(serverReceiveTime).getTime();
  const diffHours = Math.max(0, (serverMs - phoneMs) / (1000 * 60 * 60));
  const offset = Math.abs(clockOffsetMinutes ?? (serverMs - phoneMs) / 60000);

  return {
    suspiciousClock: offset > CLOCK_OFFSET_THRESHOLD_MIN,
    lateSync: diffHours > LATE_SYNC_THRESHOLD_HOURS,
    syncDelayHours: Math.round(diffHours),
  };
}

export function getOverdueHours(submittedAt?: string, inspectedAt?: string): number {
  if (!submittedAt || inspectedAt) return 0;
  const elapsedHours = Math.floor((Date.now() - new Date(submittedAt).getTime()) / (1000 * 60 * 60));
  return elapsedHours > SLA_HOURS ? elapsedHours - SLA_HOURS : 0;
}
