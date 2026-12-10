import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../../store/deliveryStore';

type PeriodType = 'Today' | 'Week' | 'Month';

export default function EarningsScreen() {
  const [period, setPeriod] = useState<PeriodType>('Today');
  const { profile, earningsHistory } = useDeliveryStore();

  const totalEarnings =
    period === 'Today'
      ? profile.totalEarningsToday
      : period === 'Week'
      ? profile.totalEarningsToday * 6.5
      : profile.totalEarningsToday * 26;

  const totalDeliveries =
    period === 'Today'
      ? profile.totalDeliveriesToday
      : period === 'Week'
      ? profile.totalDeliveriesToday * 6
      : profile.totalDeliveriesToday * 24;

  const avgPerDelivery =
    totalDeliveries > 0 ? Math.round(totalEarnings / totalDeliveries) : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Earnings</Text>
        <TouchableOpacity
          onPress={() => Alert.alert('Bank Account', 'Settlements are credited daily to your linked HDFC Bank A/c ending in 4108.')}
        >
          <Ionicons name="card-outline" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Period Selector Tabs */}
        <View style={styles.tabContainer}>
          {(['Today', 'Week', 'Month'] as const).map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.tabBtn, period === p && styles.tabBtnActive]}
              onPress={() => setPeriod(p)}
            >
              <Text
                style={[styles.tabBtnText, period === p && styles.tabBtnTextActive]}
              >
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Hero Earnings Card */}
        <View style={styles.heroEarningsCard}>
          <Text style={styles.heroSubtitle}>
            {period === 'Today' ? "Today's Earnings" : `${period}ly Total Earnings`}
          </Text>
          <Text style={styles.heroAmount}>{formatINR(totalEarnings)}</Text>

          <View style={styles.heroDivider} />

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatNum}>{totalDeliveries}</Text>
              <Text style={styles.heroStatDesc}>Deliveries</Text>
            </View>

            <View style={styles.heroVDivider} />

            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatNum}>{formatINR(avgPerDelivery)}</Text>
              <Text style={styles.heroStatDesc}>Avg. per delivery</Text>
            </View>
          </View>
        </View>

        {/* Payout Transfer Notice */}
        <View style={styles.payoutNoticeCard}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
          <Text style={styles.payoutNoticeText}>
            Auto-settlement scheduled at 11:59 PM today to primary bank.
          </Text>
        </View>

        {/* Recent Deliveries Header */}
        <Text style={styles.sectionHeader}>Trip History</Text>

        {/* Deliveries List */}
        {earningsHistory.map((item, idx) => (
          <View key={`${item.orderId}-${idx}`} style={styles.historyRow}>
            <View style={styles.historyLeft}>
              <View style={styles.receiptIconCircle}>
                <Ionicons name="receipt-outline" size={16} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.historyOrderId}>{item.orderId}</Text>
                <Text style={styles.historyTime}>{item.time} • {item.pickup}</Text>
              </View>
            </View>

            <Text style={styles.historyAmount}>+{formatINR(item.amount)}</Text>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#EEEEEE',
    borderRadius: 10,
    padding: 3,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabBtnTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  heroEarningsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  heroSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroAmount: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginVertical: 8,
  },
  heroDivider: {
    height: 1,
    width: '100%',
    backgroundColor: '#F3F4F6',
    marginVertical: 14,
  },
  heroStatsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
  },
  heroStatCol: {
    alignItems: 'center',
  },
  heroStatNum: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  heroStatDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  heroVDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#F3F4F6',
  },
  payoutNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  payoutNoticeText: {
    fontSize: 12.5,
    color: '#15803D',
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  receiptIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyOrderId: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  historyTime: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  historyAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.success,
  },
});
