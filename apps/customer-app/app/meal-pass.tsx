import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS, MEAL_PASS_DEPOSIT_PRESETS, formatINR } from '@zisti/shared';
import { useAuthStore } from '../store/authStore';
import { useWalletStore } from '../store/walletStore';

export default function MealPassScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const { getWallet, processMealPassDeposit } = useWalletStore();
  const wallet = getWallet(customerId);

  const [amountInput, setAmountInput] = useState('100');
  const parsedAmount = Math.max(0, Number(amountInput) || 0);
  const previewBonus = Math.round(parsedAmount * 0.1 * 100) / 100;
  const previewTotal = parsedAmount + previewBonus;

  const handleDeposit = (paymentStatus: 'SUCCESS' | 'FAILED' | 'CANCELLED') => {
    if (parsedAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid deposit amount.');
      return;
    }

    const ref = `MP-${Date.now()}`;
    const res = processMealPassDeposit({
      customerId,
      amount: parsedAmount,
      paymentStatus,
      paymentReference: ref,
      idempotencyKey: `idem-${ref}`,
    });

    if (res.credited) {
      Alert.alert(
        'Meal Pass Credited!',
        `Deposited ${formatINR(res.depositedAmount)} + 10% Bonus (${formatINR(res.bonusCredited)}) = ${formatINR(res.depositedAmount + res.bonusCredited)} added to your wallet.`
      );
    } else {
      Alert.alert(
        `Payment ${res.status}`,
        'No wallet balance or promotional bonus was credited.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Meal Pass Wallet</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Wallet Balance Hero Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeaderRow}>
            <Text style={styles.balanceLabel}>TOTAL AVAILABLE BALANCE</Text>
            <View style={styles.offerPill}>
              <Text style={styles.offerPillText}>10% EXTRA BONUS</Text>
            </View>
          </View>
          <Text style={styles.totalAmount}>{formatINR(wallet.totalBalance)}</Text>

          <View style={styles.splitRow}>
            <View style={styles.splitCol}>
              <Text style={styles.splitLabel}>Deposited Funds</Text>
              <Text style={styles.splitValue}>{formatINR(wallet.depositedBalance)}</Text>
            </View>
            <View style={styles.splitDivider} />
            <View style={styles.splitCol}>
              <Text style={styles.splitLabel}>Promotional 10% Bonus</Text>
              <Text style={[styles.splitValue, { color: '#FDE68A' }]}>
                {formatINR(wallet.bonusBalance)}
              </Text>
            </View>
          </View>
        </View>

        {/* Offer Callout */}
        <View style={styles.promoBanner}>
          <Ionicons name="sparkles" size={20} color="#15803D" />
          <Text style={styles.promoText}>
            Deposit ₹100 → Get ₹10 Extra → Total ₹110. Use your Meal Pass wallet on any Zisti food order!
          </Text>
        </View>

        {/* Add Money Section */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add Money to Meal Pass</Text>

          <View style={styles.presetsGrid}>
            {MEAL_PASS_DEPOSIT_PRESETS.map((preset) => {
              const isSelected = parsedAmount === preset.deposit;
              return (
                <TouchableOpacity
                  key={preset.deposit}
                  style={[styles.presetBtn, isSelected && styles.presetBtnSelected]}
                  onPress={() => setAmountInput(String(preset.deposit))}
                >
                  <Text style={[styles.presetAmount, isSelected && { color: COLORS.primary }]}>
                    {formatINR(preset.deposit)}
                  </Text>
                  <Text style={styles.presetBonus}>
                    +{formatINR(preset.bonus)} Extra → {formatINR(preset.total)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>Or Enter Custom Deposit Amount (₹)</Text>
          <TextInput
            style={styles.amountInput}
            keyboardType="numeric"
            value={amountInput}
            onChangeText={setAmountInput}
            placeholder="Enter amount (e.g. 500)"
            placeholderTextColor={COLORS.textMuted}
          />

          {/* Live Credit Breakdown */}
          <View style={styles.breakdownBox}>
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownLabel}>Customer Deposit</Text>
              <Text style={styles.breakdownValue}>{formatINR(parsedAmount)}</Text>
            </View>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: COLORS.success }]}>
                10% Meal Pass Bonus
              </Text>
              <Text style={[styles.breakdownValue, { color: COLORS.success }]}>
                +{formatINR(previewBonus)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownTotalLabel}>Total Wallet Credit</Text>
              <Text style={styles.breakdownTotalValue}>{formatINR(previewTotal)}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.payBtn}
            activeOpacity={0.9}
            onPress={() => handleDeposit('SUCCESS')}
          >
            <Text style={styles.payBtnText}>
              Pay {formatINR(parsedAmount)} & Get {formatINR(previewTotal)}
            </Text>
          </TouchableOpacity>

          {__DEV__ && (
            <View style={styles.testOutcomeRow}>
              <TouchableOpacity
                style={styles.testOutcomeBtn}
                onPress={() => handleDeposit('FAILED')}
              >
                <Text style={styles.testOutcomeText}>Test Failed Payment</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.testOutcomeBtn}
                onPress={() => handleDeposit('CANCELLED')}
              >
                <Text style={styles.testOutcomeText}>Test Cancelled Payment</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Wallet Transaction History Ledger */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Wallet Ledger & History</Text>
          {wallet.transactions.length === 0 ? (
            <Text style={styles.emptyText}>
              No transactions yet. Add money above to get an instant 10% bonus!
            </Text>
          ) : (
            <View style={styles.ledgerList}>
              {wallet.transactions.map((txn) => {
                const isDebit = txn.type === 'ORDER_DEBIT';
                const isBonus = txn.type === 'BONUS_10_PERCENT';
                const isSuccess = txn.status === 'SUCCESS';
                return (
                  <View key={txn.id} style={styles.txnRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.txnDesc}>{txn.description}</Text>
                      <Text style={styles.txnMeta}>
                        {new Date(txn.createdAt).toLocaleString()} • Ref: {txn.paymentReference}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.txnAmount,
                          !isSuccess
                            ? { color: COLORS.textMuted }
                            : isDebit
                            ? { color: COLORS.primary }
                            : { color: COLORS.success },
                        ]}
                      >
                        {!isSuccess
                          ? formatINR(txn.amount)
                          : isDebit
                          ? `-${formatINR(txn.amount)}`
                          : `+${formatINR(txn.amount)}`}
                      </Text>
                      <Text
                        style={[
                          styles.txnStatus,
                          isSuccess
                            ? { color: isBonus ? '#15803D' : COLORS.textSecondary }
                            : { color: '#DC2626' },
                        ]}
                      >
                        {isBonus ? '10% BONUS' : txn.status}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={{ height: 30 }} />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  balanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  balanceHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFE4E6',
    letterSpacing: 0.7,
  },
  offerPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  offerPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  totalAmount: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 6,
    marginBottom: 16,
  },
  splitRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.16)',
    borderRadius: 12,
    padding: 12,
  },
  splitCol: {
    flex: 1,
    alignItems: 'center',
  },
  splitDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  splitLabel: {
    fontSize: 11,
    color: '#FFE4E6',
    fontWeight: '600',
  },
  splitValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 3,
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  promoText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#15803D',
    lineHeight: 17,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  presetBtn: {
    width: '48%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  presetBtnSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  presetAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  presetBonus: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.successDark,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  amountInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 14,
  },
  breakdownBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    marginBottom: 14,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  breakdownLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 6,
  },
  breakdownTotalLabel: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  breakdownTotalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.primary,
  },
  payBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  testOutcomeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  testOutcomeBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  testOutcomeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  ledgerList: {
    gap: 10,
  },
  txnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  txnDesc: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  txnMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  txnAmount: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  txnStatus: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },
});
