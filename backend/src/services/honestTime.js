const DAY_MS = 24 * 60 * 60 * 1000;

exports.checkAndFlag = async (rfi, userId, phoneTime, trustedReference = {}) => {
  const receivedAt = new Date();
  const eventAt = phoneTime ? new Date(phoneTime) : null;
  const previousClockFlag = rfi.suspiciousClock;
  const previousLateFlag = rfi.lateSync;

  rfi.serverReceiveTime = receivedAt;
  if (eventAt && !Number.isNaN(eventAt.getTime())) {
    rfi.phoneTime = eventAt;
    rfi.lateSync = receivedAt.getTime() - eventAt.getTime() > DAY_MS;
  }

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
    rfi.suspiciousClock = Math.abs(rfi.clockOffset) > 30;
    rfi.trustedPhoneTime = trustedPhoneTime;
    rfi.trustedServerTime = trustedServerTime;
  }
  if (eventAt && !Number.isNaN(eventAt.getTime())) {
    const adjustedEventTime = eventAt.getTime() - (trustedClockOffset || 0) * 60000;
    rfi.lateSync = receivedAt.getTime() - adjustedEventTime > DAY_MS;
  }

  if (rfi.submittedAt && !rfi.inspectedAt) {
    const dueAt = new Date(rfi.submittedAt).getTime() + 2 * DAY_MS;
    rfi.isOverdue = receivedAt.getTime() > dueAt;
    rfi.daysOverdue = rfi.isOverdue ? workingDaysAfter(new Date(dueAt), receivedAt) : 0;
  } else {
    rfi.isOverdue = false;
    rfi.daysOverdue = 0;
  }

  await rfi.save();

  if (userId && !previousClockFlag && rfi.suspiciousClock) {
    await rfi.addAuditEntry('flag_phone_clock', userId, false, true, 'suspiciousClock');
  }
  if (userId && !previousLateFlag && rfi.lateSync) {
    await rfi.addAuditEntry('flag_late_sync', userId, false, true, 'lateSync');
  }

  return {
    phoneClockWrong: rfi.suspiciousClock,
    lateSync: rfi.lateSync,
    isOverdue: rfi.isOverdue,
    daysOverdue: rfi.daysOverdue,
    clockOffset: rfi.clockOffset,
  };
};

function workingDaysAfter(start, end) {
  const current = new Date(start);
  current.setUTCHours(0, 0, 0, 0);
  const endDate = new Date(end);
  endDate.setUTCHours(0, 0, 0, 0);
  let count = 0;
  while (current < endDate) {
    current.setUTCDate(current.getUTCDate() + 1);
    if (current.getUTCDay() !== 0 && current.getUTCDay() !== 6) count += 1;
  }
  return count;
}

exports.calculateWorkingDays = async (startDate, endDate, holidayList = []) => {
  const current = new Date(startDate);
  const end = new Date(endDate);
  current.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(0, 0, 0, 0);
  let count = 0;
  while (current <= end) {
    const date = current.toISOString().slice(0, 10);
    const holidayDates = holidayList.map((holiday) => new Date(holiday).toISOString().slice(0, 10));
    if (
      current.getUTCDay() !== 0 &&
      current.getUTCDay() !== 6 &&
      !holidayDates.includes(date)
    ) {
      count += 1;
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return count;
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
