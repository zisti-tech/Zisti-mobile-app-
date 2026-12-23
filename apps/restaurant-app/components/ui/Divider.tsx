import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { RESTAURANT_COLORS } from '../../theme/tokens';

interface DividerProps {
  verticalMargin?: number;
  style?: StyleProp<ViewStyle>;
}

export const Divider: React.FC<DividerProps> = ({ verticalMargin = 0, style }) => {
  return (
    <View
      style={[
        styles.divider,
        verticalMargin ? { marginVertical: verticalMargin } : null,
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  divider: {
    height: 1,
    backgroundColor: RESTAURANT_COLORS.border,
  },
});
