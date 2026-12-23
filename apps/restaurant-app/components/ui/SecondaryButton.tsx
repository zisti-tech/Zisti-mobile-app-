import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  TOUCH_TARGET_MIN,
} from '../../theme/tokens';
import { MOTION_DURATIONS, useReducedMotion } from '../../utils/motion';

interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const SecondaryButton: React.FC<SecondaryButtonProps> = ({
  label,
  onPress,
  disabled = false,
  loading = false,
  leftIcon,
  style,
  accessibilityLabel,
}) => {
  const isDisabled = disabled || loading;
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue: number) => {
    if (reducedMotion || isDisabled) return;
    Animated.timing(scale, {
      toValue,
      duration: MOTION_DURATIONS.press,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.985)}
        onPressOut={() => animateTo(1)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        style={[styles.button, isDisabled && styles.disabled]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={RESTAURANT_COLORS.textPrimary} />
        ) : (
          <>
            {leftIcon}
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: RESTAURANT_RADII.button,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    backgroundColor: RESTAURANT_COLORS.surface,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: RESTAURANT_SPACING.xs,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    color: RESTAURANT_COLORS.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
});
