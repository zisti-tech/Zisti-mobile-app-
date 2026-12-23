import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { EarningsBreakdown } from '../utils/earningsHelpers';

interface Props {
  breakdown: EarningsBreakdown | null;
}

export const EarningsBreakdownCard: React.FC<Props> = ({ breakdown }) => {
  const rows: { label: string; amount: number; isDeduction?: boolean }[] = [];

  if (breakdown) {
    if (breakdown.basePay !== undefined) {
      rows.push({ label: 'Base Delivery Pay', amount: breakdown.basePay });
    }
    if (breakdown.distancePay !== undefined) {
      rows.push({ label: 'Distance Pay', amount: breakdown.distancePay });
    }
    if (breakdown.incentives !== undefined) {
      rows.push({ label: 'Incentives', amount: breakdown.incentives });
    }
    if (breakdown.bonuses !== undefined) {
      rows.push({ label: 'Bonuses', amount: breakdown.bonuses });
    }
    if (breakdown.adjustments !== undefined) {
      rows.push({ label: 'Adjustments', amount: breakdown.adjustments });
    }
    if (breakdown.deductions !== undefined && breakdown.deductions > 0) {
      rows.push({
        label: 'Deductions',
        amount: breakdown.deductions,
        isDeduction: true,
      });
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Earnings Breakdown</Text>
        <Ionicons
          name="receipt-outline"
          size={18}
          color={DELIVERY_THEME.textSecondary}
        />
      </View>

      {!breakdown || rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Detailed pay components (base pay, distance pay, incentives, and deductions) will appear here once synced with the earnings backend.
          </Text>
        </View>
      ) : (
        <View style={styles.rowsBox}>
          {rows.map((row) => (
            <View key={row.label} style={styles.row}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Text
                style={[
                  styles.rowAmount,
                  row.isDeduction && styles.deductionAmount,
                ]}
              >
                {row.isDeduction ? '-' : ''}
                {formatINR(Math.abs(row.amount))}
              </Text>
            </View>
          ))}

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.totalLabel}>Total Payable Earnings</Text>
            <Text style={styles.totalAmount}>
              {formatINR(breakdown.totalPayable)}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  emptyBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
  },
  emptyText: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 18,
  },
  rowsBox: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  rowAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
  },
  deductionAmount: {
    color: DELIVERY_THEME.error,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 2,
  },
  totalLabel: {
    fontSize: 14.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
  },
});
