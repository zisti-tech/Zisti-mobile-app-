import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { MOTION_DURATIONS, useReducedMotion } from '../../utils/motion';

interface FadeInSectionProps {
  children: React.ReactNode;
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
}

export const FadeInSection: React.FC<FadeInSectionProps> = ({
  children,
  delayMs = 0,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const hasAnimated = useRef(false);
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 6)).current;

  useEffect(() => {
    if (reducedMotion || hasAnimated.current) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    hasAnimated.current = true;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: MOTION_DURATIONS.normal,
        delay: delayMs,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: MOTION_DURATIONS.normal,
        delay: delayMs,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delayMs, opacity, translateY, reducedMotion]);

  return (
    <Animated.View
      style={[
        {
          opacity,
          transform: [{ translateY }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
};
