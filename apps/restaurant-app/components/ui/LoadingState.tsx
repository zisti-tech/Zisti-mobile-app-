import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import {
  RESTAURANT_COLORS,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../../theme/tokens';
import { Card } from './Card';

interface LoadingStateProps {
  message?: string;
  style?: StyleProp<ViewStyle>;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading...',
  style,
}) => {
  return (
    <Card style={[styles.card, style]}>
      <ActivityIndicator size="small" color={RESTAURANT_COLORS.accent} />
      <Text style={styles.message}>{message}</Text>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: RESTAURANT_SPACING.lg,
    gap: RESTAURANT_SPACING.sm,
  },
  message: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    fontWeight: '600',
  },
});
