import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { PartnerBankSummary } from '../utils/earningsHelpers';

interface Props {
  bankAccount: PartnerBankSummary | null;
}

export const BankAccountCard: React.FC<Props> = ({ bankAccount }) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Bank Account for Payouts</Text>
        <Ionicons
          name="business-outline"
          size={18}
          color={DELIVERY_THEME.textSecondary}
        />
      </View>

      {!bankAccount ? (
        <View style={styles.emptyBox}>
          <Ionicons
            name="card-outline"
            size={20}
            color={DELIVERY_THEME.textSecondary}
          />
          <Text style={styles.emptyText}>
            No verified payout bank account linked yet. Bank details are synced after onboarding verification.
          </Text>
        </View>
      ) : (
        <View style={styles.detailsBox}>
          <View style={styles.row}>
            <Text style={styles.label}>Bank Name</Text>
            <Text style={styles.value}>{bankAccount.bankName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Account Number</Text>
            <Text style={styles.value}>{bankAccount.maskedAccountNumber}</Text>
          </View>
          {bankAccount.ifscCode ? (
            <View style={styles.row}>
              <Text style={styles.label}>IFSC Code</Text>
              <Text style={styles.value}>{bankAccount.ifscCode}</Text>
            </View>
          ) : null}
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
  },
  emptyText: {
    flex: 1,
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 18,
  },
  detailsBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  value: {
    fontSize: 13.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
});
