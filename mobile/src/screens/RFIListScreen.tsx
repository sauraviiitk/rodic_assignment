import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { RFICard } from '@/components/RFICard';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList, RootStackParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';

type FilterType = 'all' | 'pending' | 'inspected' | 'approved' | 'rejected' | 'overdue';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyRFIsTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const RFIListScreen: React.FC<Props> = ({ navigation, route }) => {
  const { rfis, refreshRFIs } = useMobileRFI();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>(
    route.params?.initialFilter ?? 'all'
  );
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (route.params?.initialFilter) {
      setActiveFilter(route.params.initialFilter);
    }
  }, [route.params?.initialFilter]);

  const overdueCount = useMemo(() => rfis.filter((r) => r.isOverdue).length, [rfis]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rfis.filter((r) => {
      const matchQuery =
        !q ||
        r.displayId.toLowerCase().includes(q) ||
        r.package.toLowerCase().includes(q) ||
        r.layer.toLowerCase().includes(q);
      if (!matchQuery) return false;
      if (activeFilter === 'all') return true;
      if (activeFilter === 'overdue') return r.isOverdue;
      if (activeFilter === 'pending') return r.status === 'Submitted';
      if (activeFilter === 'inspected') return r.status === 'Inspected';
      if (activeFilter === 'approved') return r.status === 'Approved';
      if (activeFilter === 'rejected') return r.status === 'Rejected' || r.status === 'Closed';
      return true;
    });
  }, [rfis, search, activeFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshRFIs();
    } finally {
      setRefreshing(false);
    }
  };

  const tabs: Array<{ key: FilterType; label: string; isError?: boolean }> = [
    { key: 'all', label: `All (${rfis.length})` },
    { key: 'pending', label: 'Pending' },
    { key: 'inspected', label: 'Inspected' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'overdue', label: `Overdue (${overdueCount})`, isError: true },
  ];

  return (
    <View style={styles.screen}>
      <AppHeader
        title="My Assigned RFIs"
        onPressNotifications={() => navigation.navigate('AlertsTab')}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} />
        }
      >
        {/* Search & Refresh Bar */}
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <MaterialIcons
              name="search"
              size={20}
              color={MOBILE_THEME.colors.secondaryText}
              style={styles.searchIcon}
            />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search RFI ID or Package..."
              placeholderTextColor={MOBILE_THEME.colors.secondaryText}
              style={styles.searchInput}
            />
          </View>
          <TouchableOpacity
            onPress={() => void handleRefresh()}
            accessibilityLabel="Refresh cached RFIs"
            style={styles.refreshBtn}
          >
            <MaterialIcons name="refresh" size={22} color={MOBILE_THEME.colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {tabs.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveFilter(tab.key)}
                style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    active
                      ? styles.chipTextActive
                      : tab.isError
                      ? styles.chipTextError
                      : styles.chipTextInactive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Offline Cache Notice */}
        <View style={styles.cacheNotice}>
          <View style={styles.cacheNoticeLeft}>
            <MaterialIcons name="download-done" size={18} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.cacheNoticeText}>Showing downloaded RFIs available offline</Text>
          </View>
          <Text style={styles.readOnlyText}>Read-only</Text>
        </View>

        {/* List or Empty State */}
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialIcons name="search-off" size={40} color={MOBILE_THEME.colors.secondaryText} />
            <Text style={styles.emptyTitle}>No matching RFIs</Text>
            <Text style={styles.emptySub}>
              Try clearing your search query or switching back to the All filter.
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSearch('');
                setActiveFilter('all');
              }}
              style={styles.resetBtn}
            >
              <Text style={styles.resetBtnText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map((rfi) => (
            <RFICard
              key={rfi._id}
              rfi={rfi}
              onPress={() =>
                rfi.hasConflict
                  ? navigation.navigate('ConflictResolution', { rfiId: rfi._id })
                  : navigation.navigate('RFIDetail', { rfiId: rfi._id })
              }
            />
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.background,
  },
  scroll: { flex: 1 },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchWrap: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  searchInput: {
    minHeight: 48,
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    paddingLeft: 40,
    paddingRight: 12,
    fontSize: 14,
    color: MOBILE_THEME.colors.onSurface,
  },
  refreshBtn: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9999,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
  },
  chipInactive: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: MOBILE_THEME.colors.onPrimary,
  },
  chipTextInactive: {
    color: MOBILE_THEME.colors.onSurface,
  },
  chipTextError: {
    color: MOBILE_THEME.colors.error,
  },
  cacheNotice: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cacheNoticeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cacheNoticeText: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onLightBlue,
  },
  readOnlyText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  emptyCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  emptySub: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
    textAlign: 'center',
  },
  resetBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
});
