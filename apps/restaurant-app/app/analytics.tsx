import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  FadeInSection,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../components/ui';
import { VegBadge } from '../components/VegBadge';
import { useRestaurantStore } from '../store/restaurantStore';
import {
  AnalyticsPeriod,
  getAnalyticsRevenueForPeriod,
} from '../utils/financialHelpers';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const PERIOD_OPTIONS: { key: AnalyticsPeriod; label: string }[] = [
  { key: 'TODAY', label: 'Today' },
  { key: 'WEEK', label: 'This Week' },
  { key: 'MONTH', label: 'This Month' },
];

export default function AnalyticsScreen() {
  const router = useRouter();
  const [period, setPeriod] = useState<AnalyticsPeriod>('TODAY');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const analytics = useRestaurantStore((s) => s.analytics);
  const loadMyOrders = useRestaurantStore((s) => s.loadMyOrders);
  const loadPayoutSummary = useRestaurantStore((s) => s.loadPayoutSummary);

  useEffect(() => {
    void loadMyOrders();
    void loadPayoutSummary();
  }, [loadMyOrders, loadPayoutSummary]);

  const activeMetric = useMemo(
    () => getAnalyticsRevenueForPeriod(analytics, period),
    [analytics, period],
  );

  const maxHourly = useMemo(
    () => Math.max(...analytics.hourlyOrders.map((h) => h.count), 1),
    [analytics.hourlyOrders],
  );

  const totalHourlyOrders = useMemo(
    () => analytics.hourlyOrders.reduce((acc, h) => acc + h.count, 0),
    [analytics.hourlyOrders],
  );

  const handleSelectPeriod = useCallback((next: AnalyticsPeriod) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPeriod(next);
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([loadMyOrders(), loadPayoutSummary()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadMyOrders, loadPayoutSummary]);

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
        <Text style={styles.headerTitle}>Analytics & Revenue</Text>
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
        {/* Date-Range Filter */}
        <View style={styles.filterRow}>
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                activeOpacity={0.8}
                onPress={() => handleSelectPeriod(opt.key)}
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

        {/* Primary Revenue Hero */}
        <FadeInSection>
          <Card style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroLabel}>
                {activeMetric.label.toUpperCase()}
              </Text>
              <Text style={styles.heroValue}>
                {formatINR(activeMetric.revenue)}
              </Text>
            </View>
            <StatusBadge
              label={`${analytics.acceptanceRate}% Accepted`}
              tone="success"
            />
          </View>

          <Divider verticalMargin={14} />

          <View style={styles.kpiRow}>
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>
                {formatINR(analytics.avgOrderValue)}
              </Text>
              <Text style={styles.kpiLabel}>Avg Order</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>{analytics.avgPrepMins} mins</Text>
              <Text style={styles.kpiLabel}>Avg Prep</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>{totalHourlyOrders}</Text>
              <Text style={styles.kpiLabel}>Peak Orders</Text>
            </View>
          </View>
        </Card>
        </FadeInSection>

        {/* Period Comparison Summary */}
        <View style={styles.compareRow}>
          <Card style={styles.compareCard}>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>Today</Text>
            <Text style={styles.compareVal}>
              {formatINR(analytics.todayRevenue)}
            </Text>
          </Card>
          <Card style={styles.compareCard}>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>This Week</Text>
            <Text style={styles.compareVal}>
              {formatINR(analytics.weekRevenue)}
            </Text>
          </Card>
          <Card style={styles.compareCard}>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>This Month</Text>
            <Text style={styles.compareVal}>
              {formatINR(analytics.monthRevenue)}
            </Text>
          </Card>
        </View>

        {/* Peak Hours Bar Chart */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Peak Hours Order Volume"
            subtitle="Order distribution across service hours"
          />
          {analytics.hourlyOrders.length === 0 ? (
            <EmptyState
              icon="bar-chart-outline"
              title="No hourly order data yet"
              description="Hourly order trends will appear once orders are recorded."
            />
          ) : (
            <Card>
              <View style={styles.barChart}>
                {analytics.hourlyOrders.map((slot) => {
                  const barHeight = Math.max(
                    12,
                    Math.round((slot.count / maxHourly) * 110),
                  );
                  return (
                    <View key={slot.label} style={styles.barCol}>
                      <Text style={styles.barCount}>{slot.count}</Text>
                      <View style={[styles.bar, { height: barHeight }]} />
                      <Text style={styles.barLabel}>{slot.label}</Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          )}
        </View>

        {/* Top Selling Dishes */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Best-Performing Menu Items"
            subtitle="Ranked by revenue contribution"
          />
          {analytics.topDishes.length === 0 ? (
            <EmptyState
              icon="restaurant-outline"
              title="No dish performance data yet"
              description="Top-selling items will appear as orders complete."
            />
          ) : (
            <Card padded={false}>
              {analytics.topDishes.map((dish, idx) => (
                <View
                  key={dish.name}
                  style={[
                    styles.dishRow,
                    idx === analytics.topDishes.length - 1 &&
                      styles.dishRowLast,
                  ]}
                >
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{idx + 1}</Text>
                  </View>
                  <VegBadge isVeg={dish.isVeg} size={13} />
                  <View style={styles.dishInfo}>
                    <Text style={styles.dishName} numberOfLines={1}>
                      {dish.name}
                    </Text>
                    <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                      {dish.ordersCount} orders
                    </Text>
                  </View>
                  <Text style={styles.dishRev}>{formatINR(dish.revenue)}</Text>
                </View>
              ))}
            </Card>
          )}
        </View>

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
  heroCard: {
    padding: RESTAURANT_SPACING.screen,
  },
  heroTopRow: {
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
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  kpiDivider: {
    width: 1,
    height: 28,
    backgroundColor: RESTAURANT_COLORS.border,
  },
  kpiVal: {
    fontSize: 16,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  kpiLabel: {
    ...RESTAURANT_TYPOGRAPHY.caption,
  },
  compareRow: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.xs,
  },
  compareCard: {
    flex: 1,
    padding: 12,
    gap: 4,
  },
  compareVal: {
    fontSize: 14.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  sectionBlock: {
    gap: RESTAURANT_SPACING.sm,
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 152,
    paddingTop: 10,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
    marginBottom: 4,
  },
  bar: {
    width: 24,
    borderRadius: 7,
    backgroundColor: RESTAURANT_COLORS.accent,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textSecondary,
    marginTop: 6,
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: 10,
  },
  dishRowLast: {
    borderBottomWidth: 0,
  },
  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 12,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  dishInfo: {
    flex: 1,
    gap: 2,
  },
  dishName: {
    fontSize: 14,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  dishRev: {
    fontSize: 14.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.success,
  },
});
