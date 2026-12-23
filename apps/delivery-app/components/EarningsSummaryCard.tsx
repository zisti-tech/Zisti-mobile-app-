import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';

interface Props {
  dateRangeLabel: string;
  availability: 'READY' | 'EMPTY' | 'UNAVAILABLE';
  unavailableReason?: string;
  totalEarnings: number | null;
  completedDeliveries: number | null;
  previousPeriodDelta: { amount: number; label: string } | null;
  isLoading?: boolean;
  onRetry?: () => void;
}

export const EarningsSummaryCard: React.FC<Props> = ({
  dateRangeLabel,
  availability,
  unavailableReason,
  totalEarnings,
  completedDeliveries,
  previousPeriodDelta,
  isLoading,
  onRetry,
}) => {
  const avgPerDelivery =
    totalEarnings !== null &&
    completedDeliveries !== null &&
    completedDeliveries > 0
      ? Math.round(totalEarnings / completedDeliveries)
      : null;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.datePill}>
          <Ionicons
            name="calendar-outline"
            size={13}
            color={DELIVERY_THEME.textSecondary}
          />
          <Text style={styles.dateText}>{dateRangeLabel}</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={DELIVERY_THEME.primary} />
          <Text style={styles.stateText}>Loading earnings summary…</Text>
        </View>
      ) : availability === 'UNAVAILABLE' ? (
        <View style={styles.stateBox}>
          <View style={styles.unavailableIconCircle}>
            <Ionicons
              name="cloud-offline-outline"
              size={22}
              color={DELIVERY_THEME.warning}
            />
          </View>
          <Text style={styles.unavailableTitle}>Earnings Data Unavailable</Text>
          <Text style={styles.stateText}>
            {unavailableReason ||
              'Connect to the Zisti earnings backend to view live figures.'}
          </Text>
          {onRetry ? (
            <TouchableOpacity
              style={styles.retryBtn}
              activeOpacity={0.85}
              onPress={onRetry}
            >
              <Ionicons
                name="refresh"
                size={15}
                color={DELIVERY_THEME.primary}
              />
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <>
          <Text style={styles.caption}>Total Earnings</Text>
          <Text style={styles.amount}>
            {totalEarnings !== null ? formatINR(totalEarnings) : '--'}
          </Text>

          {previousPeriodDelta ? (
            <View
              style={[
                styles.deltaPill,
                previousPeriodDelta.amount >= 0
                  ? styles.deltaPositive
                  : styles.deltaNegative,
              ]}
            >
              <Ionicons
                name={
                  previousPeriodDelta.amount >= 0
                    ? 'trending-up'
                    : 'trending-down'
                }
                size={14}
                color={
                  previousPeriodDelta.amount >= 0
                    ? DELIVERY_THEME.success
                    : DELIVERY_THEME.error
                }
              />
              <Text
                style={[
                  styles.deltaText,
                  {
                    color:
                      previousPeriodDelta.amount >= 0
                        ? DELIVERY_THEME.success
                        : DELIVERY_THEME.error,
                  },
                ]}
              >
                {previousPeriodDelta.amount >= 0 ? '+' : ''}
                {formatINR(previousPeriodDelta.amount)} {previousPeriodDelta.label}
              </Text>
            </View>
          ) : null}

          <View style={styles.divider} />

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statValue}>
                {completedDeliveries !== null ? completedDeliveries : '--'}
              </Text>
              <Text style={styles.statLabel}>Completed Deliveries</Text>
            </View>

            <View style={styles.vDivider} />

            <View style={styles.statCol}>
              <Text style={styles.statValue}>
                {avgPerDelivery !== null ? formatINR(avgPerDelivery) : '--'}
              </Text>
              <Text style={styles.statLabel}>Avg. Per Delivery</Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  devPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  devPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  caption: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  amount: {
    fontSize: 38,
    fontWeight: '900',
    color: DELIVERY_THEME.textPrimary,
    textAlign: 'center',
    marginTop: 4,
  },
  deltaPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  deltaPositive: {
    backgroundColor: '#DCFCE7',
  },
  deltaNegative: {
    backgroundColor: '#FEE2E2',
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 16,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  vDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#F3F4F6',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  statLabel: {
    fontSize: 11.5,
    color: DELIVERY_THEME.textSecondary,
    fontWeight: '600',
  },
  stateBox: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  unavailableIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  stateText: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
});
