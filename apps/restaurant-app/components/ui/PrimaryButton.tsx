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

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'accent' | 'destructive';
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  onPress,
  variant = 'accent',
  disabled = false,
  loading = false,
  leftIcon,
  style,
  accessibilityLabel,
}) => {
  const isDisabled = disabled || loading;
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const bgColor =
    variant === 'destructive' ? RESTAURANT_COLORS.error : RESTAURANT_COLORS.accent;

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
        activeOpacity={0.85}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.985)}
        onPressOut={() => animateTo(1)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        style={[
          styles.button,
          { backgroundColor: bgColor },
          isDisabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={RESTAURANT_COLORS.white} />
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
    minHeight: TOUCH_TARGET_MIN + 2,
    borderRadius: RESTAURANT_RADII.button,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: RESTAURANT_SPACING.xs,
  },
  disabled: {
    opacity: 0.52,
  },
  label: {
    color: RESTAURANT_COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
