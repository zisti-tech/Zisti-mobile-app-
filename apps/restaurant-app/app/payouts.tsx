import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import {
  Card,
  Divider,
  EmptyState,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import {
  computePayoutSummary,
  filterPayoutsByStatus,
  getPayoutStatusMeta,
  PayoutFilter,
} from '../utils/financialHelpers';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FILTER_OPTIONS: { key: PayoutFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'PAID', label: 'Paid' },
];

export default function PayoutsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<PayoutFilter>('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const partner = useRestaurantStore((s) => s.partner);
  const payouts = useRestaurantStore((s) => s.payouts);
  const payoutSummary = useRestaurantStore((s) => s.payoutSummary);
  const isPayoutsLoading = useRestaurantStore((s) => s.isPayoutsLoading);
  const payoutsError = useRestaurantStore((s) => s.payoutsError);
  const loadPayoutSummary = useRestaurantStore((s) => s.loadPayoutSummary);

  useEffect(() => {
    void loadPayoutSummary();
  }, [loadPayoutSummary]);

  const localSummary = useMemo(() => computePayoutSummary(payouts), [payouts]);
  const summary = payoutSummary
    ? {
        pendingAmount: payoutSummary.pendingAmount,
        settledAmount: payoutSummary.settledAmount,
        settledCount: payoutSummary.settledCount,
        upcomingPayout: localSummary.upcomingPayout,
      }
    : localSummary;
  const filteredPayouts = useMemo(
    () => filterPayoutsByStatus(payouts, filter),
    [payouts, filter],
  );

  const handleSelectFilter = useCallback((next: PayoutFilter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(next);
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadPayoutSummary();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadPayoutSummary]);

  const upcomingMeta = summary.upcomingPayout
    ? getPayoutStatusMeta(summary.upcomingPayout.status)
    : null;

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={RESTAURANT_COLORS.textPrimary}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payouts & Settlements</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={RESTAURANT_COLORS.accent}
            colors={[RESTAURANT_COLORS.accent]}
          />
        }
      >
        {isPayoutsLoading && !payoutSummary ? (
          <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
            <ActivityIndicator size="large" color={RESTAURANT_COLORS.accent} />
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>
              Loading payout summary...
            </Text>
          </Card>
        ) : payoutsError ? (
          <Card>
            <Text style={[RESTAURANT_TYPOGRAPHY.caption, { color: RESTAURANT_COLORS.error }]}>
              {payoutsError}
            </Text>
            <TouchableOpacity
              onPress={() => void loadPayoutSummary()}
              style={{ marginTop: 8, alignSelf: 'flex-start' }}
            >
              <Text style={{ color: RESTAURANT_COLORS.accent, fontWeight: '700', fontSize: 13 }}>
                Retry
              </Text>
            </TouchableOpacity>
          </Card>
        ) : null}

        {/* Settlement Hero Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>PENDING SETTLEMENT</Text>
              <Text style={styles.heroValue}>
                {formatINR(summary.pendingAmount)}
              </Text>
            </View>
            {upcomingMeta ? (
              <StatusBadge label={upcomingMeta.label} tone={upcomingMeta.tone} />
            ) : (
              <StatusBadge label="Up to Date" tone="success" />
            )}
          </View>

          {summary.upcomingPayout ? (
            <Text style={styles.heroSub}>
              {summary.upcomingPayout.periodLabel} •{' '}
              {summary.upcomingPayout.settledDate}
            </Text>
          ) : null}

          <Divider verticalMargin={14} />

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statVal}>
                {formatINR(summary.settledAmount)}
              </Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>Total Paid Out</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statVal}>{summary.settledCount}</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Completed Settlements
              </Text>
            </View>
          </View>
        </Card>

        {/* Settlement Account Summary */}
        <Card style={styles.bankCard}>
          <View style={styles.bankIconBox}>
            <Ionicons
              name="business-outline"
              size={20}
              color={RESTAURANT_COLORS.accent}
            />
          </View>
          <View style={styles.bankInfo}>
            <Text style={styles.bankTitle}>{partner.name}</Text>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>
              Partner ID: {partner.id} • Automated Settlement Cycle
            </Text>
          </View>
        </Card>

        {/* Settlement History */}
        <SectionHeader
          title="Settlement History"
          subtitle={`${filteredPayouts.length} ${
            filteredPayouts.length === 1 ? 'record' : 'records'
          }`}
        />

        <View style={styles.filterRow}>
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                activeOpacity={0.8}
                onPress={() => handleSelectFilter(opt.key)}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {filteredPayouts.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No settlement records"
            description="Settlement cycles and transaction references will appear here."
          />
        ) : (
          filteredPayouts.map((item) => {
            const badge = getPayoutStatusMeta(item.status);
            return (
              <Card key={item.id} style={styles.payoutCard}>
                <View style={styles.topRow}>
                  <Text style={styles.periodText}>{item.periodLabel}</Text>
                  <StatusBadge label={badge.label} tone={badge.tone} showDot />
                </View>

                <Divider verticalMargin={10} />

                <View style={styles.line}>
                  <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
                    Gross Order Sales
                  </Text>
                  <Text style={styles.lineVal}>
                    {formatINR(item.grossSales)}
                  </Text>
                </View>
                <View style={styles.line}>
                  <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
                    Platform Commission
                  </Text>
                  <Text style={styles.feeVal}>
                    -{formatINR(item.commissionFee)}
                  </Text>
                </View>
                <View style={styles.line}>
                  <Text style={styles.netLabel}>Net Payout</Text>
                  <Text style={styles.netVal}>
                    {formatINR(item.netPayout)}
                  </Text>
                </View>

                <Text style={styles.utrText}>
                  {item.settledDate} • Ref: {item.utrReference}
                </Text>
              </Card>
            );
          })
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RESTAURANT_COLORS.surface,
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...RESTAURANT_TYPOGRAPHY.sectionTitle,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  heroCard: {
    padding: RESTAURANT_SPACING.screen,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: RESTAURANT_SPACING.sm,
  },
  heroLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
    letterSpacing: 0.7,
  },
  heroValue: {
    ...RESTAURANT_TYPOGRAPHY.metricHero,
    marginTop: 4,
  },
  heroSub: {
    ...RESTAURANT_TYPOGRAPHY.caption,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: RESTAURANT_COLORS.border,
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  bankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: RESTAURANT_SPACING.sm,
  },
  bankIconBox: {
    width: 42,
    height: 42,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankInfo: {
    flex: 1,
    gap: 2,
  },
  bankTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.xs,
  },
  filterPill: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN - 6,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.surface,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: RESTAURANT_COLORS.textPrimary,
    borderColor: RESTAURANT_COLORS.textPrimary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  filterTextActive: {
    color: RESTAURANT_COLORS.white,
  },
  payoutCard: {
    padding: RESTAURANT_SPACING.md,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  periodText: {
    fontSize: 15,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
    flex: 1,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  lineVal: {
    fontSize: 13.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textPrimary,
  },
  feeVal: {
    fontSize: 13.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  netLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  netVal: {
    fontSize: 16,
    fontWeight: '800',
    color: RESTAURANT_COLORS.success,
  },
  utrText: {
    ...RESTAURANT_TYPOGRAPHY.caption,
    marginTop: 4,
  },
});
