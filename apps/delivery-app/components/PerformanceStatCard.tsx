import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  accentColor?: string;
}

export const PerformanceStatCard: React.FC<Props> = ({
  icon,
  label,
  value,
  accentColor = DELIVERY_THEME.primary,
}) => (
  <View style={styles.card}>
    <View style={[styles.iconWrap, { backgroundColor: `${accentColor}14` }]}>
      <Ionicons name={icon} size={17} color={accentColor} />
    </View>
    <Text style={styles.value} numberOfLines={1}>
      {value}
    </Text>
    <Text style={styles.label} numberOfLines={2}>
      {label}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    alignItems: 'flex-start',
    gap: 6,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 17,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 15,
  },
});
