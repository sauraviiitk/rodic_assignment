import { useCallback, useEffect, useState } from 'react';
import { useRFI } from './useRFI';

export function useSync() {
  const { isOnline, fetchRFIs } = useRFI();
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() =>
    localStorage.getItem('rodic_last_sync')
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const triggerSync = useCallback(async () => {
    if (!isOnline) return;
    setIsSyncing(true);
    try {
      await fetchRFIs();
      const now = new Date().toISOString();
      localStorage.setItem('rodic_last_sync', now);
      setLastSyncedAt(now);
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, fetchRFIs]);

  useEffect(() => {
    if (isOnline) {
      void triggerSync();
    }
  }, [isOnline]);

  return { isOnline, isSyncing, lastSyncedAt, triggerSync };
}
