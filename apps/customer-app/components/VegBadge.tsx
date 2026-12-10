import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '@zisti/shared';

interface Props {
  isVeg: boolean;
  size?: number;
}

export const VegBadge: React.FC<Props> = ({ isVeg, size = 16 }) => {
  const borderColor = isVeg ? COLORS.vegGreen : COLORS.nonVegRed;
  const dotColor = isVeg ? COLORS.vegGreen : COLORS.nonVegRed;
  const dotSize = Math.max(6, Math.round(size * 0.45));

  return (
    <View
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderColor,
          borderRadius: Math.round(size * 0.2),
        },
      ]}
    >
      <View
        style={[
          styles.dot,
          {
            width: dotSize,
            height: dotSize,
            backgroundColor: dotColor,
            borderRadius: isVeg ? dotSize / 2 : 2,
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
