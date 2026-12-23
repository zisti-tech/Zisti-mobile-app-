import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { formatINR, RestaurantOrderStage, RestaurantPartnerOrder } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  TOUCH_TARGET_MIN,
} from '../../theme/tokens';
import { EmptyState, ErrorState, ScreenContainer } from '../../components/ui';
import { RestaurantHeader } from '../../components/RestaurantHeader';
import { RestaurantSidebar } from '../../components/RestaurantSidebar';
import { OrderCard } from '../../components/OrderCard';
import { useRestaurantStore } from '../../store/restaurantStore';
import { filterOrdersByStage } from '../../utils/dashboardOrdersHelpers';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const STAGE_TABS: { key: RestaurantOrderStage; label: string }[] = [
  { key: 'INCOMING', label: 'Incoming' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY_FOR_PICKUP', label: 'Ready' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function OrdersScreen() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeStage, setActiveStage] =
    useState<RestaurantOrderStage>('INCOMING');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const orders = useRestaurantStore((s) => s.orders);
  const isOrdersLoading = useRestaurantStore((s) => s.isOrdersLoading);
  const ordersError = useRestaurantStore((s) => s.ordersError);
  const loadMyOrders = useRestaurantStore((s) => s.loadMyOrders);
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

  const filtered = useMemo(
    () => filterOrdersByStage(orders, activeStage),
    [orders, activeStage],
  );

  const handleSelectStage = useCallback((stage: RestaurantOrderStage) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActionError(null);
    setActiveStage(stage);
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setActionError(null);
    try {
      await loadMyOrders();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadMyOrders]);

  const handleAccept = useCallback(
    async (orderId: string) => {
      if (processingOrderId) return;
      setActionError(null);
      setProcessingOrderId(orderId);
      try {
        const res = await acceptOrder(orderId);
        if (!res.ok) {
          setActionError(res.message);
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
        `Reject #${order.id}?`,
        `Confirm rejecting ${order.customerName}'s order (${formatINR(order.amount)}).`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reject',
            style: 'destructive',
            onPress: async () => {
              if (processingOrderId) return;
              setActionError(null);
              setProcessingOrderId(order.id);
              try {
                const res = await rejectOrder(order.id, 'Rejected by restaurant');
                if (!res.ok) {
                  setActionError(res.message);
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
      setActionError(null);
      setProcessingOrderId(orderId);
      try {
        const res = await advanceOrderStage(orderId);
        if (!res.ok) {
          setActionError(res.message);
        }
      } finally {
        setProcessingOrderId(null);
      }
    },
    [advanceOrderStage, processingOrderId],
  );

  return (
    <ScreenContainer>
      <StatusBar style="dark" />
      <RestaurantHeader
        onOpenMenu={() => setSidebarOpen(true)}
        subtitle="Order Management"
      />

      {/* Horizontal Stage Filter Bar */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
        >
          {STAGE_TABS.map((tab) => {
            const count = filterOrdersByStage(orders, tab.key).length;
            const selected = activeStage === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabPill, selected && styles.tabPillSelected]}
                activeOpacity={0.82}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => handleSelectStage(tab.key)}
              >
                <Text
                  style={[styles.tabText, selected && styles.tabTextSelected]}
                >
                  {tab.label} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
        {actionError || ordersError ? (
          <ErrorState
            message={actionError || ordersError || ''}
            retryLabel="Retry"
            onRetry={() => {
              setActionError(null);
              void loadMyOrders();
            }}
          />
        ) : null}

        {isOrdersLoading && orders.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
            <ActivityIndicator size="large" color={RESTAURANT_COLORS.accent} />
            <Text style={{ fontSize: 13, color: RESTAURANT_COLORS.textSecondary }}>
              Loading restaurant orders...
            </Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title={`No ${activeStage.toLowerCase().replace(/_/g, ' ')} orders`}
            description="Switch tabs above to inspect other kitchen and delivery stages."
          />
        ) : (
          filtered.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isProcessing={processingOrderId === order.id}
              onAccept={handleAccept}
              onReject={handleReject}
              onAdvanceStage={handleAdvance}
            />
          ))
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      <RestaurantSidebar
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeKey="orders"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabsWrapper: {
    backgroundColor: RESTAURANT_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
  },
  tabsScroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: 10,
    gap: RESTAURANT_SPACING.xs,
  },
  tabPill: {
    minHeight: TOUCH_TARGET_MIN - 6,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  tabPillSelected: {
    backgroundColor: RESTAURANT_COLORS.accent,
    borderColor: RESTAURANT_COLORS.accent,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  tabTextSelected: {
    color: RESTAURANT_COLORS.white,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
});
