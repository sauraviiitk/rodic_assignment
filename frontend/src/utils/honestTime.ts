import { SLA_HOURS } from '@/config/constants';

/**
 * Calculate working days between two dates (Variant C: excludes Sundays and configured holidays).
 */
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

  let workingDays = 0;
  while (cursor < target) {
    cursor.setDate(cursor.getDate() + 1);
    const dayOfWeek = cursor.getDay();
    const isoDay = cursor.toISOString().slice(0, 10);
    if (dayOfWeek !== 0 && !holidaySet.has(isoDay)) {
      workingDays += 1;
    }
  }
  return workingDays;
}

export function checkClockValidity(
  phoneTime: Date | string,
  serverReceiveTime: Date | string,
  clockOffsetMinutes?: number
): { phoneClockWrong: boolean; lateSync: boolean } {
  const phoneMs = new Date(phoneTime).getTime();
  const serverMs = new Date(serverReceiveTime).getTime();
  const offset = Math.abs(clockOffsetMinutes ?? (serverMs - phoneMs) / 60000);

  return {
    phoneClockWrong: offset > 30,
    lateSync: phoneMs + 24 * 60 * 60 * 1000 < serverMs,
  };
}

export function getElapsedHours(submittedAt?: string | Date, inspectedAt?: string | Date): number {
  if (!submittedAt) return 0;
  const startMs = new Date(submittedAt).getTime();
  const endMs = inspectedAt ? new Date(inspectedAt).getTime() : Date.now();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0;
  return Math.floor((endMs - startMs) / (1000 * 60 * 60));
}

export function isOverdue(submittedAt?: string | Date, inspectedAt?: string | Date): boolean {
  if (!submittedAt || inspectedAt) return false;
  return getElapsedHours(submittedAt) > SLA_HOURS;
}
