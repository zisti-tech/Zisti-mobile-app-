import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { PayoutStatus, PayoutSummary } from '../utils/earningsHelpers';

interface Props {
  payout: PayoutSummary | null;
}

const PAYOUT_STATUS_STYLE: Record<
  PayoutStatus,
  { label: string; bg: string; fg: string }
> = {
  PENDING: { label: 'Pending', bg: '#FEF3C7', fg: '#92400E' },
  PROCESSING: { label: 'Processing', bg: '#DBEAFE', fg: '#1E40AF' },
  PAID: { label: 'Paid', bg: '#DCFCE7', fg: '#15803D' },
  FAILED: { label: 'Failed', bg: '#FEE2E2', fg: '#B91C1C' },
};

export const PayoutStatusCard: React.FC<Props> = ({ payout }) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Payouts & Settlements</Text>
        <Ionicons
          name="wallet-outline"
          size={18}
          color={DELIVERY_THEME.primary}
        />
      </View>

      {!payout ? (
        <View style={styles.unavailableBox}>
          <Ionicons
            name="time-outline"
            size={20}
            color={DELIVERY_THEME.textSecondary}
          />
          <Text style={styles.unavailableText}>
            Available balance, pending settlements, and payout history will appear once connected to the payouts backend.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.balanceRow}>
            <View style={styles.balanceTile}>
              <Text style={styles.balanceLabel}>Available Balance</Text>
              <Text style={styles.balanceValue}>
                {payout.availableBalance !== undefined
                  ? formatINR(payout.availableBalance)
                  : '--'}
              </Text>
            </View>
            <View style={styles.balanceTile}>
              <Text style={styles.balanceLabel}>Pending Payout</Text>
              <Text style={styles.balanceValuePending}>
                {payout.pendingAmount !== undefined
                  ? formatINR(payout.pendingAmount)
                  : '--'}
              </Text>
            </View>
          </View>

          {payout.lastCompletedPayout ? (
            <View style={styles.lastPayoutBox}>
              <View>
                <Text style={styles.lastPayoutLabel}>Last Completed Payout</Text>
                <Text style={styles.lastPayoutDate}>
                  {payout.lastCompletedPayout.date}
                </Text>
              </View>
              <View style={styles.lastPayoutRight}>
                <Text style={styles.lastPayoutAmount}>
                  {formatINR(payout.lastCompletedPayout.amount)}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        PAYOUT_STATUS_STYLE[payout.lastCompletedPayout.status].bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color:
                          PAYOUT_STATUS_STYLE[payout.lastCompletedPayout.status].fg,
                      },
                    ]}
                  >
                    {PAYOUT_STATUS_STYLE[payout.lastCompletedPayout.status].label}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {payout.history.length > 0 ? (
            <View style={styles.historyList}>
              <Text style={styles.subHeader}>Recent Payouts</Text>
              {payout.history.map((entry) => {
                const badge = PAYOUT_STATUS_STYLE[entry.status];
                return (
                  <View key={entry.id} style={styles.historyRow}>
                    <View>
                      <Text style={styles.historyDate}>{entry.date}</Text>
                      {entry.reference ? (
                        <Text style={styles.historyRef}>Ref: {entry.reference}</Text>
                      ) : null}
                    </View>
                    <View style={styles.historyRight}>
                      <Text style={styles.historyAmount}>
                        {formatINR(entry.amount)}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text style={[styles.statusText, { color: badge.fg }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </>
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
  unavailableBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
  },
  unavailableText: {
    flex: 1,
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 18,
  },
  balanceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  balanceTile: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  balanceLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
  },
  balanceValuePending: {
    fontSize: 18,
    fontWeight: '900',
    color: DELIVERY_THEME.warning,
  },
  lastPayoutBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  lastPayoutLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
  },
  lastPayoutDate: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  lastPayoutRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  lastPayoutAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  historyList: {
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  subHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: DELIVERY_THEME.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  historyDate: {
    fontSize: 13,
    fontWeight: '600',
    color: DELIVERY_THEME.textPrimary,
  },
  historyRef: {
    fontSize: 11.5,
    color: DELIVERY_THEME.textSecondary,
  },
  historyRight: {
    alignItems: 'flex-end',
    gap: 3,
  },
  historyAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
});
