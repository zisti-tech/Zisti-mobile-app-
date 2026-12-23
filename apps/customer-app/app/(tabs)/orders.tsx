import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, Order, formatINR } from '@zisti/shared';
import { useOrderStore } from '../../store/orderStore';
import { useAuthStore } from '../../store/authStore';
import { getCustomerApiUrl } from '../../utils/apiConfig';
import { isFailureTerminalStatus, isTerminalOrderStatus } from '../../utils/orderTracking';

function getOrderStatusBadge(status: Order['status']): {
  label: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  if (status === 'DELIVERED') {
    return { label: 'Delivered', color: COLORS.success, icon: 'checkmark-circle' };
  }
  if (status === 'CANCELLED') {
    return { label: 'Cancelled', color: '#DC2626', icon: 'close-circle' };
  }
  if (status === 'REJECTED' || status === 'FAILED') {
    return { label: status === 'REJECTED' ? 'Rejected' : 'Failed', color: '#DC2626', icon: 'alert-circle' };
  }
  return { label: 'In Progress', color: COLORS.primary, icon: 'time' };
}

export default function OrdersScreen() {
  const router = useRouter();
  const {
    activeOrder,
    orders,
    isLoadingOrders,
    ordersError,
    loadMyOrders,
  } = useOrderStore();
  const { isAuthenticated, user } = useAuthStore();

  const apiConfigured = Boolean(getCustomerApiUrl());
  const isSignedInCustomer = Boolean(isAuthenticated && !user?.isGuest);

  const handleRefresh = useCallback(() => {
    if (!apiConfigured || !isSignedInCustomer) return;
    void loadMyOrders();
  }, [apiConfigured, isSignedInCustomer, loadMyOrders]);

  useEffect(() => {
    if (apiConfigured && isSignedInCustomer) {
      void loadMyOrders();
    }
  }, [apiConfigured, isSignedInCustomer, loadMyOrders]);

  const combinedOrders: Order[] =
    orders.length > 0
      ? orders
      : !apiConfigured && __DEV__ && activeOrder
      ? [activeOrder]
      : [];

  const activeOrders = combinedOrders.filter((o) => !isTerminalOrderStatus(o.status));
  const pastOrders = combinedOrders.filter((o) => isTerminalOrderStatus(o.status));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Orders</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingOrders}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        {!isSignedInCustomer && (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Sign in to view your orders</Text>
            <Text style={styles.emptySub}>
              Track live deliveries, view order details, and reorder your favourites.
            </Text>
            <TouchableOpacity
              style={styles.primaryActionBtn}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.primaryActionBtnText}>Log In</Text>
            </TouchableOpacity>
          </View>
        )}

        {isSignedInCustomer && isLoadingOrders && combinedOrders.length === 0 && (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.emptyTitle}>Loading your orders...</Text>
          </View>
        )}

        {isSignedInCustomer && !isLoadingOrders && ordersError && combinedOrders.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="cloud-offline-outline" size={40} color={COLORS.primary} />
            <Text style={styles.emptyTitle}>Could not load orders</Text>
            <Text style={styles.emptySub}>{ordersError}</Text>
            <TouchableOpacity style={styles.primaryActionBtn} onPress={handleRefresh}>
              <Text style={styles.primaryActionBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {isSignedInCustomer &&
          !isLoadingOrders &&
          !ordersError &&
          combinedOrders.length === 0 && (
            <View style={styles.emptyCard}>
              <Ionicons name="fast-food-outline" size={40} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No orders yet</Text>
              <Text style={styles.emptySub}>
                Explore restaurants nearby and place your first order on Zisti.
              </Text>
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() => router.push('/(tabs)')}
              >
                <Text style={styles.primaryActionBtnText}>Browse Restaurants</Text>
              </TouchableOpacity>
            </View>
          )}

        {activeOrders.map((order) => (
          <View key={order.id} style={styles.activeOrderCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.liveIndicator}>
                <View style={styles.pulseDot} />
                <Text style={styles.liveLabel}>IN PROGRESS</Text>
              </View>
              <Text style={styles.orderId}>#{order.id}</Text>
            </View>

            <Text style={styles.restaurantName}>{order.restaurant.name}</Text>
            <Text style={styles.orderItemsSummary}>
              {order.items.map((i) => `${i.quantity}x ${i.menuItem.name}`).join(', ')}
            </Text>

            <View style={styles.cardFooterRow}>
              <Text style={styles.orderAmount}>
                {formatINR(order.pricing.grandTotal)}
              </Text>
              <TouchableOpacity
                style={styles.trackBtn}
                onPress={() =>
                  router.push({
                    pathname: '/tracking/[orderId]',
                    params: { orderId: order.id },
                  })
                }
              >
                <Text style={styles.trackBtnText}>Track Order</Text>
                <Ionicons name="arrow-forward" size={14} color="#FFFFFF" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {pastOrders.length > 0 && (
          <>
            <Text style={styles.pastOrdersTitle}>Past Orders</Text>
            {pastOrders.map((order) => {
              const badge = getOrderStatusBadge(order.status);
              const isFailed = isFailureTerminalStatus(order.status);
              return (
                <TouchableOpacity
                  key={order.id}
                  activeOpacity={0.85}
                  style={styles.pastCard}
                  onPress={() =>
                    router.push({
                      pathname: '/tracking/[orderId]',
                      params: { orderId: order.id },
                    })
                  }
                >
                  <View style={styles.pastHeader}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.pastRestName}>{order.restaurant.name}</Text>
                      <Text style={styles.pastDate}>
                        {order.placedAt ? `${order.placedAt} • ` : ''}
                        {badge.label}
                      </Text>
                    </View>
                    <Ionicons name={badge.icon} size={20} color={badge.color} />
                  </View>

                  <Text style={styles.pastItemsText}>
                    {order.items.map((i) => `${i.quantity}x ${i.menuItem.name}`).join(', ')}
                  </Text>

                  <View style={styles.pastFooter}>
                    <Text style={styles.pastAmount}>{formatINR(order.pricing.grandTotal)}</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={styles.detailsBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/tracking/[orderId]',
                            params: { orderId: order.id },
                          })
                        }
                      >
                        <Text style={styles.detailsBtnText}>Details</Text>
                      </TouchableOpacity>
                      {!isFailed && order.restaurant.id ? (
                        <TouchableOpacity
                          style={styles.reorderBtn}
                          onPress={() => router.push(`/restaurant/${order.restaurant.id}`)}
                        >
                          <Text style={styles.reorderBtnText}>Reorder</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryActionBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  activeOrderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    marginRight: 6,
  },
  liveLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
  },
  orderId: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  restaurantName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  orderItemsSummary: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
  },
  orderAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  trackBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  trackBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pastOrdersTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  pastCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  pastHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pastRestName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pastDate: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  pastItemsText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginVertical: 10,
  },
  pastFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
    paddingTop: 10,
  },
  pastAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  detailsBtn: {
    borderWidth: 1,
    borderColor: '#D4D4D4',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  detailsBtnText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  reorderBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: 8,
  },
  reorderBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
