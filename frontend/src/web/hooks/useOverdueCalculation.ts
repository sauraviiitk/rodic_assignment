import { useMemo } from 'react';
import { ENGINEER_DIRECTORY } from '@/config/constants';
import { calculateWorkingDays, getElapsedHours, isOverdue } from '@/utils/honestTime';
import type { RFI } from '@/types';

export interface OverdueRFIItem {
  rfi: RFI;
  engineerName: string;
  elapsedHours: number;
  workingDaysOverdue: number;
}

export interface EngineerOverdueSummary {
  engineerKey: string;
  engineerName: string;
  count: number;
  maxWorkingDays: number;
}

export function resolveEngineerName(rfi: RFI): string {
  if (rfi.assignedEngineerName) return rfi.assignedEngineerName;
  const match = ENGINEER_DIRECTORY.find(
    (e) => e.id === rfi.assignedEngineer || e.name === rfi.assignedEngineer
  );
  if (match) return match.name;
  return rfi.assignedEngineer ? `Engineer (${rfi.assignedEngineer.slice(-6)})` : 'Unassigned';
}

export function useOverdueCalculation(rfis: RFI[]) {
  return useMemo(() => {
    const overdueItems: OverdueRFIItem[] = [];
    const byEngineerMap = new Map<string, EngineerOverdueSummary>();

    for (const rfi of rfis) {
      const overdue = rfi.isOverdue || isOverdue(rfi.submittedAt, rfi.inspectedAt);
      if (!overdue) continue;

      const elapsedHours = getElapsedHours(rfi.submittedAt, rfi.inspectedAt);
      const workingDaysOverdue =
        rfi.daysOverdue > 0
          ? rfi.daysOverdue
          : rfi.submittedAt
          ? Math.max(
              1,
              calculateWorkingDays(
                new Date(new Date(rfi.submittedAt).getTime() + 48 * 3600 * 1000),
                new Date()
              )
            )
          : 1;

      const engineerName = resolveEngineerName(rfi);
      overdueItems.push({ rfi, engineerName, elapsedHours, workingDaysOverdue });

      const existing = byEngineerMap.get(engineerName) ?? {
        engineerKey: engineerName,
        engineerName,
        count: 0,
        maxWorkingDays: 0,
      };
      existing.count += 1;
      existing.maxWorkingDays = Math.max(existing.maxWorkingDays, workingDaysOverdue);
      byEngineerMap.set(engineerName, existing);
    }

    overdueItems.sort((a, b) => b.elapsedHours - a.elapsedHours);

    return {
      overdueItems,
      byEngineer: Array.from(byEngineerMap.values()).sort((a, b) => b.count - a.count),
      totalOverdue: overdueItems.length,
    };
  }, [rfis]);
}
