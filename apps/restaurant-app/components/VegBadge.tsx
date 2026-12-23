import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '@zisti/shared';

interface Props {
  isVeg: boolean;
  size?: number;
}

export const VegBadge: React.FC<Props> = ({ isVeg, size = 14 }) => {
  const color = isVeg ? COLORS.vegGreen : COLORS.nonVegRed;
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderColor: color, borderRadius: 3 },
      ]}
    >
      <View
        style={[
          styles.dot,
          {
            width: Math.max(5, size * 0.45),
            height: Math.max(5, size * 0.45),
            borderRadius: size,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  dot: {},
});
