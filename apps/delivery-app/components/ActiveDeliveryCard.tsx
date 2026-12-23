import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ActiveDeliveryTask } from '../store/deliveryStore';
import {
  DELIVERY_THEME,
  getDeliveryStageSummary,
} from '../utils/deliveryUiHelpers';

interface Props {
  activeDelivery: ActiveDeliveryTask | null;
  onViewDelivery: () => void;
}

export const ActiveDeliveryCard: React.FC<Props> = ({
  activeDelivery,
  onViewDelivery,
}) => {
  if (!activeDelivery) {
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="bicycle-outline" size={26} color={DELIVERY_THEME.textSecondary} />
        </View>
        <Text style={styles.emptyTitle}>No Active Delivery</Text>
        <Text style={styles.emptySub}>
          Assigned orders and live route details will appear here once accepted.
        </Text>
      </View>
    );
  }

  const stage = getDeliveryStageSummary(activeDelivery.status);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.stagePill}>
          <Text style={styles.stagePillText}>{stage.stageLabel}</Text>
        </View>
        <Text style={styles.orderId}>#{activeDelivery.orderId}</Text>
      </View>

      <View style={styles.detailRow}>
        <Ionicons name="restaurant-outline" size={16} color={DELIVERY_THEME.primary} />
        <Text style={styles.detailText} numberOfLines={1}>
          Pickup: {activeDelivery.pickupRestaurant}
        </Text>
      </View>

      <View style={styles.detailRow}>
        <Ionicons name="person-outline" size={16} color={DELIVERY_THEME.success} />
        <Text style={styles.detailText} numberOfLines={1}>
          Customer: {activeDelivery.customerName}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.viewBtn}
        activeOpacity={0.9}
        onPress={onViewDelivery}
      >
        <Ionicons name="navigate" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
        <Text style={styles.viewBtnText}>View Delivery</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  emptyCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  card: {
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
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stagePill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stagePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  orderId: {
    fontSize: 13,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detailText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textPrimary,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DELIVERY_THEME.primary,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  viewBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
