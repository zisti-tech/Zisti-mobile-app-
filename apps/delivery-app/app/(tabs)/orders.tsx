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
import { useDeliveryStore } from '../../store/deliveryStore';

export default function DeliveryOrdersScreen() {
  const router = useRouter();
  const { activeDelivery, earningsHistory } = useDeliveryStore();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Deliveries</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Active Order Card */}
        {activeDelivery && (
          <View style={styles.activeCard}>
            <View style={styles.activeHeader}>
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>ACTIVE DELIVERY</Text>
              </View>
              <Text style={styles.orderId}>#{activeDelivery.orderId}</Text>
            </View>

            <View style={styles.locationGroup}>
              <View style={styles.locRow}>
                <Ionicons name="restaurant" size={16} color="#4B5563" />
                <Text style={styles.locName}>{activeDelivery.pickupRestaurant}</Text>
              </View>
              <View style={styles.locRow}>
                <Ionicons name="location" size={16} color={COLORS.primary} />
                <Text style={styles.locName}>{activeDelivery.dropAddress}</Text>
              </View>
            </View>

            <View style={styles.cardFooter}>
              <Text style={styles.payoutText}>
                Payout: {formatINR(activeDelivery.payout)}
              </Text>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() => router.push('/navigation')}
              >
                <Text style={styles.navBtnText}>Open Navigation</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text style={styles.historyTitle}>Past Completed Deliveries</Text>

        {earningsHistory.map((item, idx) => (
          <View key={`${item.orderId}-${idx}`} style={styles.pastCard}>
            <View style={styles.pastHeader}>
              <Text style={styles.pastOrderId}>{item.orderId}</Text>
              <Text style={styles.pastAmount}>+{formatINR(item.amount)}</Text>
            </View>

            <Text style={styles.pastRouteText}>
              {item.pickup} ➔ {item.drop}
            </Text>

            <View style={styles.pastMetaRow}>
              <Text style={styles.pastTime}>{item.date}, {item.time}</Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>Completed ✓</Text>
              </View>
            </View>
          </View>
        ))}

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
  activeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  activeBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#C2410C',
  },
  orderId: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  locationGroup: {
    gap: 8,
    marginBottom: 14,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F5F5F5',
  },
  payoutText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803D',
  },
  navBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  navBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  pastCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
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
  pastOrderId: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pastAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.success,
  },
  pastRouteText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginVertical: 8,
  },
  pastMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pastTime: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  statusPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
});
