import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useOrderStore } from '../../store/orderStore';

export default function OrdersScreen() {
  const router = useRouter();
  const { activeOrder } = useOrderStore();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Orders</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Active Order Card */}
        {activeOrder && activeOrder.status !== 'DELIVERED' && (
          <View style={styles.activeOrderCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.liveIndicator}>
                <View style={styles.pulseDot} />
                <Text style={styles.liveLabel}>IN PROGRESS</Text>
              </View>
              <Text style={styles.orderId}>#{activeOrder.id}</Text>
            </View>

            <Text style={styles.restaurantName}>
              {activeOrder.restaurant.name}
            </Text>
            <Text style={styles.orderItemsSummary}>
              {activeOrder.items.map((i) => `${i.quantity}x ${i.menuItem.name}`).join(', ')}
            </Text>

            <View style={styles.cardFooterRow}>
              <Text style={styles.orderAmount}>
                {formatINR(activeOrder.pricing.grandTotal)}
              </Text>
              <TouchableOpacity
                style={styles.trackBtn}
                onPress={() =>
                  router.push({
                    pathname: '/tracking/[orderId]',
                    params: { orderId: activeOrder.id },
                  })
                }
              >
                <Text style={styles.trackBtnText}>Track Order</Text>
                <Ionicons name="arrow-forward" size={14} color="#FFFFFF" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Past Orders Section */}
        <Text style={styles.pastOrdersTitle}>Past Orders</Text>

        {/* Past Order 1 */}
        <View style={styles.pastCard}>
          <View style={styles.pastHeader}>
            <View>
              <Text style={styles.pastRestName}>The Biryani House</Text>
              <Text style={styles.pastDate}>Yesterday, 8:45 PM • Delivered</Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
          </View>

          <Text style={styles.pastItemsText}>
            1x Hyderabadi Chicken Biryani, 1x Paneer Tikka Kebab
          </Text>

          <View style={styles.pastFooter}>
            <Text style={styles.pastAmount}>₹488</Text>
            <TouchableOpacity
              style={styles.reorderBtn}
              onPress={() => router.push('/restaurant/rest-2')}
            >
              <Text style={styles.reorderBtnText}>Reorder</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Past Order 2 */}
        <View style={styles.pastCard}>
          <View style={styles.pastHeader}>
            <View>
              <Text style={styles.pastRestName}>South Spice</Text>
              <Text style={styles.pastDate}>14 Nov 2026, 9:15 AM • Delivered</Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
          </View>

          <Text style={styles.pastItemsText}>
            2x Masala Dosa with Filter Coffee
          </Text>

          <View style={styles.pastFooter}>
            <Text style={styles.pastAmount}>₹220</Text>
            <TouchableOpacity
              style={styles.reorderBtn}
              onPress={() => router.push('/restaurant/rest-4')}
            >
              <Text style={styles.reorderBtnText}>Reorder</Text>
            </TouchableOpacity>
          </View>
        </View>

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
