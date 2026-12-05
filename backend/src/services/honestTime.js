const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_TOLERANCE_MIN = 30;
const OVERDUE_WORKING_DAYS = 2;
const auditService = require('./audit');

/**
 * Variant C: working days skip Sundays and any date in the holiday list stored
 * in the database. Saturdays ARE working days at site, so they count.
 * Callers may pass a preloaded holiday list (dates or a Set of YYYY-MM-DD
 * strings) to avoid one database query per RFI; otherwise it is loaded here.
 */
async function resolveHolidayDates(holidayList) {
  if (holidayList instanceof Set) return holidayList;
  let list = holidayList;
  if (!Array.isArray(list) || list.length === 0) {
    const Holiday = require('../models/holidayModel');
    const holidays = await Holiday.find({}).select('date').lean();
    list = holidays.map((holiday) => holiday.date);
  }
  return new Set(
    list
      .map((holiday) => new Date(holiday))
      .filter((date) => !Number.isNaN(date.getTime()))
      .map((date) => date.toISOString().slice(0, 10))
  );
}

function startOfUtcDay(value) {
  const date = new Date(value);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function isWorkingDay(date, holidayDates) {
  return date.getUTCDay() !== 0 && !holidayDates.has(date.toISOString().slice(0, 10));
}

async function calculateWorkingDays(startDate, endDate, holidayList = []) {
  const holidayDates = await resolveHolidayDates(holidayList);
  const current = startOfUtcDay(startDate);
  const end = startOfUtcDay(endDate);
  let count = 0;
  // Count fully elapsed working days. When overdue, the due moment itself is
  // not overdue yet, so days overdue = working days strictly after it.
  while (current < end) {
    current.setUTCDate(current.getUTCDate() + 1);
    if (isWorkingDay(current, holidayDates)) count += 1;
  }
  return count;
}

/**
 * Variant C due date: the same time of day, N working days after submission.
 * Sundays and database holidays are skipped, so an RFI submitted on Saturday
 * 10:00 is due Tuesday 10:00 (Sunday skipped).
 */
async function addWorkingDays(startDate, workingDays, holidayList = []) {
  const holidayDates = await resolveHolidayDates(holidayList);
  const due = new Date(startDate);
  let added = 0;
  while (added < workingDays) {
    due.setUTCDate(due.getUTCDate() + 1);
    if (isWorkingDay(due, holidayDates)) added += 1;
  }
  return due;
}

/** Returns { isOverdue, daysOverdue, dueAt } evaluated at `now` (server time). */
async function evaluateOverdue(rfi, now = new Date(), holidayList) {
  if (!rfi.submittedAt || rfi.inspectedAt) {
    return { isOverdue: false, daysOverdue: 0, dueAt: null };
  }
  const holidayDates = await resolveHolidayDates(holidayList);
  const dueAt = await addWorkingDays(rfi.submittedAt, OVERDUE_WORKING_DAYS, holidayDates);
  const isOverdue = now.getTime() > dueAt.getTime();
  const daysOverdue = isOverdue ? await calculateWorkingDays(dueAt, now, holidayDates) : 0;
  return { isOverdue, daysOverdue, dueAt };
}

exports.calculateWorkingDays = calculateWorkingDays;
exports.addWorkingDays = addWorkingDays;
exports.evaluateOverdue = evaluateOverdue;
exports.resolveHolidayDates = resolveHolidayDates;
exports.OVERDUE_WORKING_DAYS = OVERDUE_WORKING_DAYS;

exports.checkAndFlag = async (rfi, userId, phoneTime, trustedReference = {}) => {
  const receivedAt = new Date();
  const eventAt = phoneTime ? new Date(phoneTime) : null;
  const hasEventTime = Boolean(eventAt && !Number.isNaN(eventAt.getTime()));
  const before = rfi.toObject();

  rfi.serverReceiveTime = receivedAt;
  if (hasEventTime) rfi.phoneTime = eventAt;

  const trustedPhoneTime = trustedReference.trustedPhoneTime
    ? new Date(trustedReference.trustedPhoneTime)
    : null;
  const trustedServerTime = trustedReference.trustedServerTime
    ? new Date(trustedReference.trustedServerTime)
    : null;
  let trustedClockOffset = rfi.clockOffset;
  if (
    trustedPhoneTime &&
    trustedServerTime &&
    !Number.isNaN(trustedPhoneTime.getTime()) &&
    !Number.isNaN(trustedServerTime.getTime())
  ) {
    trustedClockOffset = (trustedPhoneTime.getTime() - trustedServerTime.getTime()) / 60000;
    rfi.clockOffset = trustedClockOffset;
    rfi.trustedPhoneTime = trustedPhoneTime;
    rfi.trustedServerTime = trustedServerTime;
  }

  // The phone clock looks wrong when:
  //  1. a signed phone/server reference shows drift above the tolerance, or
  //  2. the inspection claims to happen in the future (after the server got it), or
  //  3. the inspection claims to happen before the RFI was even submitted.
  const toleranceMs = CLOCK_TOLERANCE_MIN * 60000;
  const driftSuspicious =
    typeof trustedClockOffset === 'number' && Math.abs(trustedClockOffset) > CLOCK_TOLERANCE_MIN;
  let futureSuspicious = false;
  let beforeSubmissionSuspicious = false;
  if (hasEventTime) {
    const adjustedEventTime = eventAt.getTime() - (trustedClockOffset || 0) * 60000;
    rfi.lateSync = receivedAt.getTime() - adjustedEventTime > DAY_MS;
    futureSuspicious = eventAt.getTime() > receivedAt.getTime() + toleranceMs;
    beforeSubmissionSuspicious = Boolean(
      rfi.submittedAt && adjustedEventTime < new Date(rfi.submittedAt).getTime() - toleranceMs
    );
  }
  rfi.suspiciousClock = driftSuspicious || futureSuspicious || beforeSubmissionSuspicious;

  const overdue = await evaluateOverdue(rfi, receivedAt);
  rfi.isOverdue = overdue.isOverdue;
  rfi.daysOverdue = overdue.daysOverdue;

  await rfi.save();
  if (userId) {
    await auditService.recordFieldChanges(rfi, userId, before, [
      'phoneTime',
      'serverReceiveTime',
      'trustedPhoneTime',
      'trustedServerTime',
      'clockOffset',
      'suspiciousClock',
      'lateSync',
      'isOverdue',
      'daysOverdue',
    ]);
  }

  return {
    phoneClockWrong: rfi.suspiciousClock,
    lateSync: rfi.lateSync,
    isOverdue: rfi.isOverdue,
    daysOverdue: rfi.daysOverdue,
    clockOffset: rfi.clockOffset,
  };
};

exports.getHonestTimeSummary = (rfi) => ({
  phoneTime: rfi.phoneTime,
  serverReceiveTime: rfi.serverReceiveTime,
  clockOffset: rfi.clockOffset,
  phoneClockWrong: rfi.suspiciousClock,
  lateSync: rfi.lateSync,
  isOverdue: rfi.isOverdue,
  daysOverdue: rfi.daysOverdue,
});
