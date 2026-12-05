const User = require('../models/userModel');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

exports.notifyEngineerAssigned = async (engineerId, rfi) => {
  const engineer = await User.findById(engineerId).select('+pushTokens');
  if (!engineer || engineer.pushTokens.length === 0) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        engineer.pushTokens.map((to) => ({
          to,
          title: 'New RFI assigned',
          body: `${rfi.package} • ${rfi.layer} inspection request`,
          data: { rfiId: String(rfi._id) },
          sound: 'default',
          channelId: 'default',
        }))
      ),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Expo push service returned HTTP ${response.status}`);
    }

    const result = await response.json();
    const rejected = (result.data ?? []).filter((ticket) => ticket.status === 'error');
    if (rejected.length > 0) {
      throw new Error(`${rejected.length} assignment notification(s) were rejected by Expo`);
    }
  } finally {
    clearTimeout(timeout);
  }
};
