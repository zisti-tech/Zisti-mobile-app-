import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, RestaurantPartnerOrder } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../../theme/tokens';
import {
  Card,
  Divider,
  EmptyState,
  FadeInSection,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../components/ui';
import { RestaurantHeader } from '../../components/RestaurantHeader';
import { RestaurantSidebar } from '../../components/RestaurantSidebar';
import { OrderCard } from '../../components/OrderCard';
import { useRestaurantStore } from '../../store/restaurantStore';
import {
  computeDashboardMetrics,
  filterOrdersByStage,
  getGreetingForHour,
} from '../../utils/dashboardOrdersHelpers';

export default function RestaurantDashboardScreen() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);

  const partner = useRestaurantStore((s) => s.partner);
  const orders = useRestaurantStore((s) => s.orders);
  const ordersError = useRestaurantStore((s) => s.ordersError);
  const menu = useRestaurantStore((s) => s.menu);
  const baselineCompletedOrders = useRestaurantStore(
    (s) => s.baselineCompletedOrders,
  );
  const analytics = useRestaurantStore((s) => s.analytics);
  const loadMyOrders = useRestaurantStore((s) => s.loadMyOrders);
  const toggleOnline = useRestaurantStore((s) => s.toggleOnline);
  const acceptOrder = useRestaurantStore((s) => s.acceptOrder);
  const rejectOrder = useRestaurantStore((s) => s.rejectOrder);
  const advanceOrderStage = useRestaurantStore((s) => s.advanceOrderStage);

  useEffect(() => {
    void loadMyOrders();
    const timer = setInterval(() => {
      void loadMyOrders({ silent: true });
    }, 20_000);
    return () => clearInterval(timer);
  }, [loadMyOrders]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        orders,
        menu,
        analytics,
        baselineCompletedOrders,
      }),
    [orders, menu, analytics, baselineCompletedOrders],
  );

  const incomingOrders = useMemo(
    () => filterOrdersByStage(orders, 'INCOMING'),
    [orders],
  );
  const preparingOrders = useMemo(
    () => filterOrdersByStage(orders, 'PREPARING'),
    [orders],
  );

  const greeting = getGreetingForHour();

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadMyOrders();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadMyOrders]);

  const handleAccept = useCallback(
    async (orderId: string) => {
      if (processingOrderId) return;
      setProcessingOrderId(orderId);
      try {
        const res = await acceptOrder(orderId);
        if (!res.ok) {
          Alert.alert('Accept Failed', res.message);
        }
      } finally {
        setProcessingOrderId(null);
      }
    },
    [acceptOrder, processingOrderId],
  );

  const handleReject = useCallback(
    (order: RestaurantPartnerOrder) => {
      Alert.alert(
        `Reject Order #${order.id}?`,
        `Are you sure you want to reject ${order.customerName}'s order (${formatINR(order.amount)})?`,
        [
          { text: 'Keep', style: 'cancel' },
          {
            text: 'Reject Order',
            style: 'destructive',
            onPress: async () => {
              if (processingOrderId) return;
              setProcessingOrderId(order.id);
              try {
                const res = await rejectOrder(order.id, 'Rejected by kitchen');
                if (!res.ok) {
                  Alert.alert('Reject Failed', res.message);
                }
              } finally {
                setProcessingOrderId(null);
              }
            },
          },
        ],
      );
    },
    [processingOrderId, rejectOrder],
  );

  const handleAdvance = useCallback(
    async (orderId: string) => {
      if (processingOrderId) return;
      setProcessingOrderId(orderId);
      try {
        const res = await advanceOrderStage(orderId);
        if (!res.ok) {
          Alert.alert('Update Failed', res.message);
        }
      } finally {
        setProcessingOrderId(null);
      }
    },
    [advanceOrderStage, processingOrderId],
  );

  const insights = useMemo(() => {
    const items: {
      key: string;
      icon: keyof typeof Ionicons.glyphMap;
      tone: 'accent' | 'warning' | 'error' | 'neutral';
      text: string;
      route?: string;
    }[] = [];

    if (!partner.isOnline) {
      items.push({
        key: 'offline',
        icon: 'power-outline',
        tone: 'error',
        text: 'Outlet is offline. Switch Online to receive new orders.',
        route: '/availability',
      });
    }
    if (metrics.pendingCount > 0) {
      items.push({
        key: 'pending',
        icon: 'notifications-outline',
        tone: 'accent',
        text: `${metrics.pendingCount} incoming ${
          metrics.pendingCount === 1 ? 'order needs' : 'orders need'
        } kitchen confirmation.`,
        route: '/(tabs)/orders',
      });
    }
    if (metrics.preparingCount > 0) {
      items.push({
        key: 'preparing',
        icon: 'flame-outline',
        tone: 'warning',
        text: `${metrics.preparingCount} ${
          metrics.preparingCount === 1 ? 'order is' : 'orders are'
        } currently being prepared.`,
        route: '/(tabs)/orders',
      });
    }
    if (metrics.unavailableMenuCount > 0) {
      items.push({
        key: 'unavailable',
        icon: 'restaurant-outline',
        tone: 'neutral',
        text: `${metrics.unavailableMenuCount} menu ${
          metrics.unavailableMenuCount === 1 ? 'item is' : 'items are'
        } marked out of stock.`,
        route: '/(tabs)/menu',
      });
    }
    return items;
  }, [partner.isOnline, metrics]);

  return (
    <ScreenContainer>
      <StatusBar style="dark" />

      <RestaurantHeader onOpenMenu={() => setSidebarOpen(true)} />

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
        {/* 1. Greeting */}
        <View style={styles.greetingBlock}>
          <Text style={styles.greetingSub}>{greeting},</Text>
          <Text style={RESTAURANT_TYPOGRAPHY.pageTitle} numberOfLines={1}>
            {partner.ownerName || partner.name}
          </Text>
        </View>

        {/* Orders Sync Error Banner */}
        {ordersError ? (
          <Card style={styles.errorCard}>
            <View style={styles.offlineRow}>
              <View style={styles.offlineTextCol}>
                <Text style={styles.errorTitle}>Unable to refresh orders</Text>
                <Text style={styles.errorSub}>{ordersError}</Text>
              </View>
              <PrimaryButton
                label="Retry"
                onPress={handleRefresh}
                style={styles.retryBtn}
              />
            </View>
          </Card>
        ) : null}

        {/* Offline Banner */}
        {!partner.isOnline ? (
          <Card style={styles.offlineCard}>
            <View style={styles.offlineRow}>
              <View style={styles.offlineTextCol}>
                <Text style={styles.offlineTitle}>Outlet is Offline</Text>
                <Text style={styles.offlineSub}>
                  Customers cannot place new orders until you switch Online.
                </Text>
              </View>
              <PrimaryButton
                label="Go Online"
                onPress={toggleOnline}
                style={styles.goOnlineBtn}
              />
            </View>
          </Card>
        ) : null}

        {/* 2. Today's Performance (Weighted Hierarchy) */}
        <SectionHeader
          title="Today's Performance"
          subtitle={`${metrics.totalOrders} total orders today`}
        />

        <FadeInSection>
          <Card style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroLabel}>TODAY&apos;S REVENUE</Text>
              <Text style={styles.heroValue}>
                {formatINR(metrics.todayRevenue)}
              </Text>
            </View>
            <StatusBadge
              label={`Avg Prep ${metrics.avgPrepMins}m`}
              tone="success"
            />
          </View>

          <Divider verticalMargin={14} />

          <View style={styles.supportRow}>
            <View style={styles.supportCell}>
              <Text style={[styles.supportVal, { color: RESTAURANT_COLORS.accent }]}>
                {metrics.pendingCount}
              </Text>
              <Text style={styles.supportLabel}>Pending</Text>
            </View>
            <View style={styles.supportDivider} />
            <View style={styles.supportCell}>
              <Text style={[styles.supportVal, { color: RESTAURANT_COLORS.warning }]}>
                {metrics.preparingCount}
              </Text>
              <Text style={styles.supportLabel}>Preparing</Text>
            </View>
            <View style={styles.supportDivider} />
            <View style={styles.supportCell}>
              <Text style={[styles.supportVal, { color: RESTAURANT_COLORS.success }]}>
                {metrics.completedCount}
              </Text>
              <Text style={styles.supportLabel}>Completed</Text>
            </View>
          </View>
        </Card>
        </FadeInSection>

        {/* 3. Operational Insights (Data-Driven Only) */}
        {insights.length > 0 ? (
          <View style={styles.sectionBlock}>
            <SectionHeader title="Operational Insights" />
            <Card padded={false}>
              {insights.map((item, idx) => (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    styles.insightRow,
                    idx === insights.length - 1 && styles.insightRowLast,
                  ]}
                  activeOpacity={0.75}
                  onPress={() => item.route && router.push(item.route as any)}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={
                      item.tone === 'error'
                        ? RESTAURANT_COLORS.error
                        : item.tone === 'accent'
                        ? RESTAURANT_COLORS.accent
                        : item.tone === 'warning'
                        ? RESTAURANT_COLORS.warning
                        : RESTAURANT_COLORS.textSecondary
                    }
                  />
                  <Text style={styles.insightText}>{item.text}</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={RESTAURANT_COLORS.textMuted}
                  />
                </TouchableOpacity>
              ))}
            </Card>
          </View>
        ) : null}

        {/* 4. Incoming Orders Preview */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Incoming Orders"
            actionLabel="All Orders →"
            onActionPress={() => router.push('/(tabs)/orders')}
            rightElement={
              incomingOrders.length > 0 ? (
                <StatusBadge
                  label={`${incomingOrders.length} New`}
                  tone="accent"
                />
              ) : undefined
            }
          />

          {incomingOrders.length === 0 ? (
            <EmptyState
              icon="checkmark-done-circle-outline"
              title="All incoming orders handled"
              description="New customer orders will appear here with a countdown timer."
              actionLabel="View Order History"
              onActionPress={() => router.push('/(tabs)/orders')}
            />
          ) : (
            incomingOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isProcessing={processingOrderId === order.id}
                onAccept={handleAccept}
                onReject={handleReject}
              />
            ))
          )}
        </View>

        {/* 5. Active Kitchen Queue */}
        {preparingOrders.length > 0 ? (
          <View style={styles.sectionBlock}>
            <SectionHeader
              title="In Kitchen"
              subtitle={`${preparingOrders.length} actively preparing`}
              actionLabel="Manage →"
              onActionPress={() => router.push('/(tabs)/orders')}
            />
            {preparingOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isProcessing={processingOrderId === order.id}
                onAdvanceStage={handleAdvance}
              />
            ))}
          </View>
        ) : null}

        {/* 6. Quick Operations Shortcuts */}
        <View style={styles.quickRow}>
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/menu')}
          >
            <Ionicons
              name="restaurant-outline"
              size={20}
              color={RESTAURANT_COLORS.accent}
            />
            <Text style={styles.quickLabel}>Menu</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.8}
            onPress={() => router.push('/analytics')}
          >
            <Ionicons
              name="bar-chart-outline"
              size={20}
              color={RESTAURANT_COLORS.textPrimary}
            />
            <Text style={styles.quickLabel}>Analytics</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickCard}
            activeOpacity={0.8}
            onPress={() => router.push('/payouts')}
          >
            <Ionicons
              name="wallet-outline"
              size={20}
              color={RESTAURANT_COLORS.success}
            />
            <Text style={styles.quickLabel}>Payouts</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <RestaurantSidebar
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeKey="dashboard"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  greetingBlock: {
    gap: 2,
  },
  greetingSub: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    fontWeight: '600',
  },
  offlineCard: {
    backgroundColor: RESTAURANT_COLORS.errorSoft,
    borderColor: RESTAURANT_COLORS.errorBorder,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: RESTAURANT_SPACING.sm,
  },
  offlineTextCol: {
    flex: 1,
    gap: 2,
  },
  offlineTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RESTAURANT_COLORS.error,
  },
  offlineSub: {
    fontSize: 12.5,
    color: RESTAURANT_COLORS.textPrimary,
    lineHeight: 17,
  },
  goOnlineBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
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
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  supportCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  supportDivider: {
    width: 1,
    height: 28,
    backgroundColor: RESTAURANT_COLORS.border,
  },
  supportVal: {
    ...RESTAURANT_TYPOGRAPHY.metric,
  },
  supportLabel: {
    ...RESTAURANT_TYPOGRAPHY.caption,
  },
  sectionBlock: {
    gap: RESTAURANT_SPACING.sm,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: RESTAURANT_SPACING.sm,
  },
  insightRowLast: {
    borderBottomWidth: 0,
  },
  insightText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textPrimary,
  },
  quickRow: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.sm,
  },
  quickCard: {
    flex: 1,
    minHeight: 74,
    backgroundColor: RESTAURANT_COLORS.surface,
    borderRadius: RESTAURANT_RADII.card,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  errorCard: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
  },
  errorSub: {
    fontSize: 12.5,
    color: '#7F1D1D',
    marginTop: 2,
  },
  retryBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
  },
});
