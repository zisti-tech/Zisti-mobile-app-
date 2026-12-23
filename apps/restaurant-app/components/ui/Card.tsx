import React from 'react';
import { View, ViewProps, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SHADOWS,
  RESTAURANT_SPACING,
} from '../../theme/tokens';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  padded?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Card: React.FC<CardProps> = ({
  children,
  padded = true,
  elevated = true,
  style,
  ...rest
}) => {
  return (
    <View
      style={[
        styles.card,
        padded && styles.padded,
        elevated && RESTAURANT_SHADOWS.card,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: RESTAURANT_COLORS.surface,
    borderRadius: RESTAURANT_RADII.card,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  padded: {
    padding: RESTAURANT_SPACING.md,
  },
});
