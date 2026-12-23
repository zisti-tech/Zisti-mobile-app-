import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { EarningsPeriod } from '../utils/earningsHelpers';

interface Props {
  selectedPeriod: EarningsPeriod;
  onSelectPeriod: (period: EarningsPeriod) => void;
}

const PERIOD_OPTIONS: { key: EarningsPeriod; label: string }[] = [
  { key: 'TODAY', label: 'Today' },
  { key: 'WEEK', label: 'This Week' },
  { key: 'MONTH', label: 'This Month' },
];

export const EarningsPeriodSelector: React.FC<Props> = ({
  selectedPeriod,
  onSelectPeriod,
}) => {
  return (
    <View style={styles.container} accessibilityRole="tablist">
      {PERIOD_OPTIONS.map((option) => {
        const isActive = selectedPeriod === option.key;
        return (
          <TouchableOpacity
            key={option.key}
            style={[styles.tab, isActive && styles.tabActive]}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectPeriod(option.key)}
          >
            <Text
              style={[styles.tabText, isActive && styles.tabTextActive]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#EAECEF',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: DELIVERY_THEME.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  tabTextActive: {
    color: DELIVERY_THEME.primary,
    fontWeight: '800',
  },
});
