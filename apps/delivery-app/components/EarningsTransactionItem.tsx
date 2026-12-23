import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { EarningsTransaction, PayoutStatus } from '../utils/earningsHelpers';

interface Props {
  item: EarningsTransaction;
}

const STATUS_BADGE_MAP: Record<
  PayoutStatus,
  { label: string; bg: string; fg: string }
> = {
  PENDING: { label: 'Pending', bg: '#FEF3C7', fg: '#92400E' },
  PROCESSING: { label: 'Processing', bg: '#DBEAFE', fg: '#1E40AF' },
  PAID: { label: 'Paid', bg: '#DCFCE7', fg: '#15803D' },
  FAILED: { label: 'Failed', bg: '#FEE2E2', fg: '#B91C1C' },
};

export const EarningsTransactionItem: React.FC<Props> = ({ item }) => {
  const isCancelled = item.status === 'CANCELLED';
  const badge = STATUS_BADGE_MAP[item.paymentStatus];

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <View
            style={[
              styles.iconCircle,
              isCancelled && styles.iconCircleCancelled,
            ]}
          >
            <Ionicons
              name={isCancelled ? 'close-circle-outline' : 'receipt-outline'}
              size={17}
              color={
                isCancelled ? DELIVERY_THEME.error : DELIVERY_THEME.primary
              }
            />
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.orderId}>{item.orderId}</Text>
            <Text style={styles.restaurant} numberOfLines={1}>
              {item.restaurantOrReference}
            </Text>
          </View>
        </View>

        <View style={styles.amountCol}>
          <Text
            style={[styles.amount, isCancelled && styles.amountCancelled]}
          >
            {isCancelled ? formatINR(0) : `+${formatINR(item.finalAmount)}`}
          </Text>
          {item.incentive !== undefined && item.incentive > 0 ? (
            <Text style={styles.incentiveText}>
              Incl. {formatINR(item.incentive)} incentive
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.bottomRow}>
        <Text style={styles.dateTime}>
          {item.date} • {item.time}
        </Text>

        <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
          <Text style={[styles.statusText, { color: badge.fg }]}>
            {isCancelled ? 'Cancelled' : badge.label}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleCancelled: {
    backgroundColor: '#FEE2E2',
  },
  infoCol: {
    flex: 1,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  restaurant: {
    fontSize: 12.5,
    fontWeight: '500',
    color: DELIVERY_THEME.textSecondary,
    marginTop: 1,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 15.5,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
  },
  amountCancelled: {
    color: DELIVERY_THEME.textSecondary,
  },
  incentiveText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
    marginTop: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  dateTime: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    fontWeight: '500',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
});
