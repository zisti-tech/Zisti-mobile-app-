import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useDeliveryStore } from '../../store/deliveryStore';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  getEarningsApiBaseUrl,
  partnerEarningsService,
} from '../../services/partnerEarningsService';
import { DELIVERY_THEME } from '../../utils/deliveryUiHelpers';
import {
  EarningsPeriod,
  RemoteEarningsPayload,
  buildEarningsViewModel,
} from '../../utils/earningsHelpers';
import { EarningsPeriodSelector } from '../../components/EarningsPeriodSelector';
import { EarningsSummaryCard } from '../../components/EarningsSummaryCard';
import { EarningsBreakdownCard } from '../../components/EarningsBreakdownCard';
import { EarningsChart } from '../../components/EarningsChart';
import { EarningsTransactionItem } from '../../components/EarningsTransactionItem';
import { PayoutStatusCard } from '../../components/PayoutStatusCard';
import { BankAccountCard } from '../../components/BankAccountCard';

export default function EarningsScreen() {
  const [period, setPeriod] = useState<EarningsPeriod>('TODAY');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [remoteData, setRemoteData] = useState<RemoteEarningsPayload | null>(null);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const { profile, earningsHistory } = useDeliveryStore();
  const { accessToken, isAuthenticated } = usePartnerAuthStore();
  const backendConfigured = Boolean(getEarningsApiBaseUrl());

  const loadRemoteEarnings = useCallback(async () => {
    if (!backendConfigured || !isAuthenticated || !accessToken) {
      setRemoteData(null);
      setRemoteError(null);
      return;
    }
    setIsRefreshing(true);
    try {
      const res = await partnerEarningsService.fetchEarningsDashboard({
        accessToken,
        period,
      });
      if (res.ok) {
        setRemoteData(res.data);
        setRemoteError(null);
      } else {
        setRemoteData(null);
        setRemoteError(res.message);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [backendConfigured, isAuthenticated, accessToken, period]);

  useEffect(() => {
    void loadRemoteEarnings();
  }, [loadRemoteEarnings]);

  const viewModel = useMemo(
    () =>
      buildEarningsViewModel({
        period,
        profile,
        history: earningsHistory,
        isDevMode: __DEV__,
        backendConfigured,
        remoteData,
      }),
    [period, profile, earningsHistory, backendConfigured, remoteData],
  );

  const handleRefresh = useCallback(() => {
    void loadRemoteEarnings();
  }, [loadRemoteEarnings]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Earnings</Text>
          <Text style={styles.headerSub}>
            Delivery payments, breakdowns & payouts
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={DELIVERY_THEME.primary}
            colors={[DELIVERY_THEME.primary]}
          />
        }
      >
        {/* 1. Period Filter */}
        <EarningsPeriodSelector
          selectedPeriod={period}
          onSelectPeriod={setPeriod}
        />

        {/* 2. Earnings Summary Card */}
        <EarningsSummaryCard
          dateRangeLabel={viewModel.dateRangeLabel}
          availability={viewModel.availability}
          unavailableReason={remoteError || viewModel.unavailableReason}
          totalEarnings={viewModel.totalEarnings}
          completedDeliveries={viewModel.completedDeliveries}
          previousPeriodDelta={viewModel.previousPeriodDelta}
          isLoading={isRefreshing}
          onRetry={handleRefresh}
        />

        {/* 3. Earnings Breakdown */}
        <EarningsBreakdownCard breakdown={viewModel.breakdown} />

        {/* 4. Weekly Earnings Chart */}
        <EarningsChart points={viewModel.chartPoints} />

        {/* 5. Delivery-wise Earnings History */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Delivery-wise History</Text>
            {viewModel.transactions.length > 0 ? (
              <Text style={styles.sectionCount}>
                {viewModel.transactions.length}{' '}
                {viewModel.transactions.length === 1 ? 'trip' : 'trips'}
              </Text>
            ) : null}
          </View>

          {viewModel.transactions.length === 0 ? (
            <View style={styles.emptyHistoryCard}>
              <Ionicons
                name="receipt-outline"
                size={22}
                color={DELIVERY_THEME.textSecondary}
              />
              <Text style={styles.emptyHistoryTitle}>
                {viewModel.availability === 'UNAVAILABLE'
                  ? 'Trip earnings unavailable'
                  : 'No completed trips for this period'}
              </Text>
              <Text style={styles.emptyHistorySub}>
                {viewModel.availability === 'UNAVAILABLE'
                  ? 'Delivery-wise payment records will sync once the earnings backend is connected.'
                  : 'Completed delivery payouts will appear here.'}
              </Text>
            </View>
          ) : (
            <View style={styles.transactionsList}>
              {viewModel.transactions.map((item) => (
                <EarningsTransactionItem key={item.orderId} item={item} />
              ))}
            </View>
          )}
        </View>

        {/* 6. Payouts & Settlements */}
        <PayoutStatusCard payout={viewModel.payout} />

        {/* 7. Bank Account Details */}
        <BankAccountCard bankAccount={viewModel.bankAccount} />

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
    justifyContent: 'space-between',
    alignItems: 'center',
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
  devHeaderPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  devHeaderPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.4,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  sectionCount: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  transactionsList: {
    gap: 10,
  },
  emptyHistoryCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    alignItems: 'center',
    gap: 6,
  },
  emptyHistoryTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  emptyHistorySub: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
