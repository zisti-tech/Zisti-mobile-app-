import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { DeliveryHistoryItem, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../../store/deliveryStore';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  deliveryDispatchService,
  getDeliveryDispatchApiBaseUrl,
} from '../../services/deliveryDispatchService';
import { DELIVERY_THEME, getDeliveryStageSummary } from '../../utils/deliveryUiHelpers';
import {
  OrderFilterTab,
  normalizeOrderId,
  partitionDeliveryOrders,
} from '../../utils/ordersListHelpers';

const FILTER_TABS: { key: OrderFilterTab; label: string }[] = [
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function DeliveryOrdersScreen() {
  const router = useRouter();
  const { activeDelivery, earningsHistory, refreshActiveAssignment } = useDeliveryStore();
  const { accessToken, isAuthenticated } = usePartnerAuthStore();
  const [selectedTab, setSelectedTab] = useState<OrderFilterTab>('ACTIVE');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [remoteHistory, setRemoteHistory] = useState<DeliveryHistoryItem[] | null>(null);
  const inFlightRef = useRef(false);

  const loadOrders = useCallback(async (isPullToRefresh = false) => {
    if (!getDeliveryDispatchApiBaseUrl() || !isAuthenticated || !accessToken) {
      setRemoteHistory(null);
      setHistoryError(null);
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isPullToRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setHistoryError(null);
    try {
      await refreshActiveAssignment();
      const res = await deliveryDispatchService.getDeliveryHistory(accessToken, {
        limit: 50,
      });
      if (res.ok) {
        setRemoteHistory(
          res.data.deliveries.map((item) => ({
            orderId: item.orderId,
            date: item.date,
            time: item.time,
            amount: item.amount,
            pickup: item.pickup,
            drop: item.drop,
            status: item.status,
          })),
        );
      } else {
        setHistoryError(res.message || 'Could not load delivery history.');
      }
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isAuthenticated, accessToken, refreshActiveAssignment]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const effectiveHistory = remoteHistory ?? earningsHistory;

  const partitioned = useMemo(
    () => partitionDeliveryOrders(activeDelivery, effectiveHistory),
    [activeDelivery, effectiveHistory],
  );

  const tabCounts: Record<OrderFilterTab, number> = {
    ACTIVE: partitioned.active ? 1 : 0,
    COMPLETED: partitioned.completed.length,
    CANCELLED: partitioned.cancelled.length,
  };

  const activeStage = partitioned.active
    ? getDeliveryStageSummary(partitioned.active.status)
    : null;

  const displayedHistory =
    selectedTab === 'COMPLETED'
      ? partitioned.completed
      : selectedTab === 'CANCELLED'
      ? partitioned.cancelled
      : [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Deliveries</Text>
          <Text style={styles.headerSub}>
            Track active orders and completed payouts
          </Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabBar}>
        {FILTER_TABS.map((tab) => {
          const isSelected = selectedTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabPill, isSelected && styles.tabPillActive]}
              activeOpacity={0.85}
              onPress={() => setSelectedTab(tab.key)}
            >
              <Text
                style={[styles.tabText, isSelected && styles.tabTextActive]}
                numberOfLines={1}
              >
                {tab.label} ({tabCounts[tab.key]})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadOrders(true)}
            tintColor={DELIVERY_THEME.primary}
            colors={[DELIVERY_THEME.primary]}
          />
        }
      >
        {selectedTab !== 'ACTIVE' && historyError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color="#B91C1C" />
            <Text style={styles.errorText}>{historyError}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => void loadOrders(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {selectedTab !== 'ACTIVE' && isLoading && remoteHistory === null ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={DELIVERY_THEME.primary} />
            <Text style={styles.loadingText}>Loading delivery history...</Text>
          </View>
        ) : null}

        {selectedTab === 'ACTIVE' ? (
          partitioned.active ? (
            <View style={styles.activeCard}>
              <View style={styles.cardTopRow}>
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>
                    {activeStage?.stageLabel || 'ACTIVE DELIVERY'}
                  </Text>
                </View>
                <Text style={styles.orderId}>
                  #{normalizeOrderId(partitioned.active.orderId)}
                </Text>
              </View>

              <View style={styles.routeBlock}>
                <View style={styles.routeRow}>
                  <View style={styles.pickupDot} />
                  <View style={styles.routeTextCol}>
                    <Text style={styles.routeLabel}>PICKUP</Text>
                    <Text style={styles.routeValue} numberOfLines={2}>
                      {partitioned.active.pickupRestaurant}
                    </Text>
                  </View>
                </View>

                <View style={styles.routeConnector} />

                <View style={styles.routeRow}>
                  <View style={styles.dropDot} />
                  <View style={styles.routeTextCol}>
                    <Text style={styles.routeLabel}>DROP-OFF</Text>
                    <Text style={styles.routeValue} numberOfLines={2}>
                      {partitioned.active.dropAddress}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.payoutCaption}>Estimated Payout</Text>
                  <Text style={styles.payoutAmount}>
                    {formatINR(partitioned.active.payout)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.navBtn}
                  activeOpacity={0.9}
                  onPress={() => router.push('/navigation')}
                >
                  <Ionicons name="navigate" size={16} color="#FFFFFF" />
                  <Text style={styles.navBtnText}>Open Navigation</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="bicycle-outline"
                  size={24}
                  color={DELIVERY_THEME.textSecondary}
                />
              </View>
              <Text style={styles.emptyTitle}>No active delivery</Text>
              <Text style={styles.emptySub}>
                Go online on the Home tab to receive new delivery requests.
              </Text>
            </View>
          )
        ) : displayedHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={
                  selectedTab === 'CANCELLED'
                    ? 'close-circle-outline'
                    : 'checkmark-done-outline'
                }
                size={24}
                color={DELIVERY_THEME.textSecondary}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {selectedTab === 'CANCELLED'
                ? 'No cancelled deliveries'
                : 'No completed deliveries yet'}
            </Text>
            <Text style={styles.emptySub}>
              {selectedTab === 'CANCELLED'
                ? 'Cancelled trips will appear here if any occur.'
                : 'Your completed deliveries and payouts will be listed here.'}
            </Text>
          </View>
        ) : (
          displayedHistory.map((item) => {
            const isCancelled = item.status === 'CANCELLED';
            const cleanId = normalizeOrderId(item.orderId);
            return (
              <View key={`${cleanId}-${item.status}`} style={styles.historyCard}>
                <View style={styles.cardTopRow}>
                  <Text style={styles.historyOrderId}>#{cleanId}</Text>
                  <Text
                    style={[
                      styles.historyAmount,
                      isCancelled && styles.historyAmountCancelled,
                    ]}
                  >
                    {isCancelled ? formatINR(0) : `+${formatINR(item.amount)}`}
                  </Text>
                </View>

                <View style={styles.historyRouteBox}>
                  <View style={styles.historyRouteRow}>
                    <Ionicons
                      name="restaurant-outline"
                      size={14}
                      color={DELIVERY_THEME.textSecondary}
                    />
                    <Text style={styles.historyRouteText} numberOfLines={1}>
                      {item.pickup}
                    </Text>
                  </View>
                  <View style={styles.historyRouteRow}>
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={DELIVERY_THEME.primary}
                    />
                    <Text style={styles.historyRouteText} numberOfLines={1}>
                      {item.drop}
                    </Text>
                  </View>
                </View>

                <View style={styles.historyMetaRow}>
                  <Text style={styles.historyTime}>
                    {item.date} • {item.time}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      isCancelled ? styles.statusPillCancelled : styles.statusPillCompleted,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        isCancelled ? styles.statusTextCancelled : styles.statusTextCompleted,
                      ]}
                    >
                      {isCancelled ? 'Cancelled' : 'Delivered'}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: DELIVERY_THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: DELIVERY_THEME.textPrimary,
  },
  headerSub: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  devBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  devBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.4,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: DELIVERY_THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
  },
  tabPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  tabPillActive: {
    backgroundColor: DELIVERY_THEME.primary,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  activeCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    gap: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  orderId: {
    fontSize: 13.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textSecondary,
  },
  routeBlock: {
    gap: 4,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  pickupDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#16A36A',
    marginTop: 5,
  },
  dropDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: DELIVERY_THEME.primary,
    marginTop: 5,
  },
  routeConnector: {
    width: 2,
    height: 14,
    backgroundColor: '#E5E7EB',
    marginLeft: 4,
  },
  routeTextCol: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: DELIVERY_THEME.textSecondary,
    letterSpacing: 0.5,
  },
  routeValue: {
    fontSize: 14,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
    marginTop: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 12,
  },
  payoutCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  payoutAmount: {
    fontSize: 17,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
    marginTop: 1,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: DELIVERY_THEME.primary,
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 12,
  },
  navBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  historyCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 10,
  },
  historyOrderId: {
    fontSize: 14,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  historyAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
  },
  historyAmountCancelled: {
    color: DELIVERY_THEME.textSecondary,
  },
  historyRouteBox: {
    gap: 6,
  },
  historyRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyRouteText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: DELIVERY_THEME.textPrimary,
  },
  historyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  historyTime: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    fontWeight: '500',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusPillCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  statusTextCompleted: {
    color: '#15803D',
  },
  statusTextCancelled: {
    color: '#B91C1C',
  },
  emptyCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 28,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  emptySub: {
    fontSize: 13,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: '#991B1B',
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: '#B91C1C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  loadingCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
});
