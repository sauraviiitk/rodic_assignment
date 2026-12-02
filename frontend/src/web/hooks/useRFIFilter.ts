import { useMemo, useState } from 'react';
import { ENGINEER_DIRECTORY } from '@/config/constants';
import { formatRFIDisplayId } from '@/utils/format';
import { isOverdue } from '@/utils/honestTime';
import type { RFI, RFIFilters } from '@/types';

export function useRFIFilter(rfis: RFI[], initialFilters: RFIFilters = {}) {
  const [filters, setFilters] = useState<RFIFilters>({
    search: initialFilters.search ?? '',
    status: initialFilters.status ?? '',
    package: initialFilters.package ?? '',
    layer: initialFilters.layer ?? '',
    engineer: initialFilters.engineer ?? '',
    overdueOnly: initialFilters.overdueOnly ?? false,
    sortOrder: initialFilters.sortOrder ?? 'desc',
  });

  const filteredRFIs = useMemo(() => {
    const query = (filters.search ?? '').trim().toLowerCase();
    const list = rfis.filter((rfi) => {
      const displayId = formatRFIDisplayId(rfi).toLowerCase();
      const engineerName = (rfi.assignedEngineerName || rfi.assignedEngineer || '').toLowerCase();
      const matchQuery =
        !query ||
        displayId.includes(query) ||
        rfi._id.toLowerCase().includes(query) ||
        rfi.package.toLowerCase().includes(query) ||
        rfi.layer.toLowerCase().includes(query) ||
        rfi.description.toLowerCase().includes(query);

      const matchStatus = !filters.status || rfi.status === filters.status;
      const matchPackage = !filters.package || rfi.package === filters.package;
      const matchLayer = !filters.layer || rfi.layer === filters.layer;
      const selectedEngineer = ENGINEER_DIRECTORY.find((engineer) => engineer.id === filters.engineer);
      const matchEngineer =
        !filters.engineer ||
        engineerName.includes(filters.engineer.toLowerCase()) ||
        rfi.assignedEngineer === filters.engineer ||
        rfi.assignedEngineerEmail === filters.engineer ||
        rfi.assignedEngineerName === selectedEngineer?.name;
      const overdue = rfi.isOverdue || isOverdue(rfi.submittedAt, rfi.inspectedAt);
      const matchOverdue = !filters.overdueOnly || overdue;

      return (
        matchQuery &&
        matchStatus &&
        matchPackage &&
        matchLayer &&
        matchEngineer &&
        matchOverdue
      );
    });

    list.sort((a, b) => {
      const dateA = a.submittedAt || a.createdAt;
      const dateB = b.submittedAt || b.createdAt;
      return filters.sortOrder === 'asc'
        ? dateA.localeCompare(dateB)
        : dateB.localeCompare(dateA);
    });

    return list;
  }, [rfis, filters]);

  const updateFilter = <K extends keyof RFIFilters>(key: K, value: RFIFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      status: '',
      package: '',
      layer: '',
      engineer: '',
      overdueOnly: false,
      sortOrder: 'desc',
    });
  };

  return { filters, setFilters, updateFilter, resetFilters, filteredRFIs };
}
