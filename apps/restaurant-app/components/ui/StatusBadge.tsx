import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { RESTAURANT_COLORS, RESTAURANT_RADII } from '../../theme/tokens';

export type StatusTone = 'success' | 'warning' | 'error' | 'accent' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  showDot?: boolean;
  style?: StyleProp<ViewStyle>;
}

const TONE_MAP: Record<
  StatusTone,
  { bg: string; border: string; fg: string }
> = {
  success: {
    bg: RESTAURANT_COLORS.successSoft,
    border: RESTAURANT_COLORS.successBorder,
    fg: RESTAURANT_COLORS.success,
  },
  warning: {
    bg: RESTAURANT_COLORS.warningSoft,
    border: RESTAURANT_COLORS.warningBorder,
    fg: RESTAURANT_COLORS.warning,
  },
  error: {
    bg: RESTAURANT_COLORS.errorSoft,
    border: RESTAURANT_COLORS.errorBorder,
    fg: RESTAURANT_COLORS.error,
  },
  accent: {
    bg: RESTAURANT_COLORS.accentSoft,
    border: RESTAURANT_COLORS.accentBorder,
    fg: RESTAURANT_COLORS.accent,
  },
  neutral: {
    bg: RESTAURANT_COLORS.surfaceMuted,
    border: RESTAURANT_COLORS.border,
    fg: RESTAURANT_COLORS.textSecondary,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'neutral',
  showDot = false,
  style,
}) => {
  const colors = TONE_MAP[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: colors.bg, borderColor: colors.border },
        style,
      ]}
    >
      {showDot ? (
        <View style={[styles.dot, { backgroundColor: colors.fg }]} />
      ) : null}
      <Text style={[styles.label, { color: colors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RESTAURANT_RADII.pill,
    borderWidth: 1,
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
