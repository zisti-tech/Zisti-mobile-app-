import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

const SPICE_LEFT_LAYER = require('../assets/spice-left-layer.png');
const SPICE_RIGHT_LAYER = require('../assets/spice-right-layer.png');

type IngredientKind = 'turmeric' | 'chilli' | 'peppercorn' | 'herb' | 'sesame' | 'ember';

interface SpiceParticleSpec {
  id: number;
  side: 'left' | 'right';
  kind: IngredientKind;
  xRatio: number;
  yRatio: number;
  size: number;
  inwardDistance: number;
  verticalDrift: number;
  rotateDeg: number;
  durationMs: number;
  delayMs: number;
  maxOpacity: number;
}

const PARTICLE_SPECS: SpiceParticleSpec[] = [
  // Left-side vibrant swirling ingredients
  { id: 1, side: 'left', kind: 'herb', xRatio: 0.04, yRatio: 0.16, size: 32, inwardDistance: 135, verticalDrift: -36, rotateDeg: 65, durationMs: 4200, delayMs: 0, maxOpacity: 0.95 },
  { id: 2, side: 'left', kind: 'chilli', xRatio: 0.08, yRatio: 0.28, size: 20, inwardDistance: 155, verticalDrift: 26, rotateDeg: 140, durationMs: 3600, delayMs: 250, maxOpacity: 0.95 },
  { id: 3, side: 'left', kind: 'turmeric', xRatio: 0.02, yRatio: 0.38, size: 16, inwardDistance: 175, verticalDrift: -28, rotateDeg: 35, durationMs: 3300, delayMs: 500, maxOpacity: 0.95 },
  { id: 4, side: 'left', kind: 'peppercorn', xRatio: 0.10, yRatio: 0.48, size: 18, inwardDistance: 145, verticalDrift: 32, rotateDeg: 95, durationMs: 4400, delayMs: 150, maxOpacity: 0.95 },
  { id: 5, side: 'left', kind: 'sesame', xRatio: 0.05, yRatio: 0.58, size: 15, inwardDistance: 165, verticalDrift: -30, rotateDeg: 110, durationMs: 3500, delayMs: 700, maxOpacity: 0.95 },
  { id: 6, side: 'left', kind: 'herb', xRatio: 0.06, yRatio: 0.69, size: 36, inwardDistance: 150, verticalDrift: -40, rotateDeg: -70, durationMs: 4600, delayMs: 400, maxOpacity: 0.95 },
  { id: 7, side: 'left', kind: 'chilli', xRatio: 0.12, yRatio: 0.76, size: 22, inwardDistance: 130, verticalDrift: -26, rotateDeg: 160, durationMs: 3900, delayMs: 900, maxOpacity: 0.92 },
  { id: 8, side: 'left', kind: 'turmeric', xRatio: 0.03, yRatio: 0.22, size: 13, inwardDistance: 150, verticalDrift: 24, rotateDeg: 25, durationMs: 3100, delayMs: 1100, maxOpacity: 0.9 },
  { id: 9, side: 'left', kind: 'ember', xRatio: 0.08, yRatio: 0.43, size: 26, inwardDistance: 185, verticalDrift: -20, rotateDeg: 18, durationMs: 2800, delayMs: 450, maxOpacity: 0.95 },
  { id: 10, side: 'left', kind: 'sesame', xRatio: 0.14, yRatio: 0.64, size: 16, inwardDistance: 135, verticalDrift: -32, rotateDeg: 85, durationMs: 3800, delayMs: 200, maxOpacity: 0.92 },
  { id: 11, side: 'left', kind: 'peppercorn', xRatio: 0.04, yRatio: 0.52, size: 15, inwardDistance: 160, verticalDrift: 20, rotateDeg: 120, durationMs: 4100, delayMs: 650, maxOpacity: 0.92 },
  { id: 12, side: 'left', kind: 'ember', xRatio: 0.11, yRatio: 0.34, size: 24, inwardDistance: 170, verticalDrift: -18, rotateDeg: 22, durationMs: 2900, delayMs: 850, maxOpacity: 0.95 },
  { id: 13, side: 'left', kind: 'turmeric', xRatio: 0.07, yRatio: 0.82, size: 15, inwardDistance: 145, verticalDrift: -38, rotateDeg: 45, durationMs: 3400, delayMs: 100, maxOpacity: 0.95 },

  // Right-side vibrant swirling ingredients
  { id: 14, side: 'right', kind: 'herb', xRatio: 0.88, yRatio: 0.18, size: 34, inwardDistance: 140, verticalDrift: 34, rotateDeg: -70, durationMs: 4300, delayMs: 150, maxOpacity: 0.95 },
  { id: 15, side: 'right', kind: 'sesame', xRatio: 0.86, yRatio: 0.29, size: 16, inwardDistance: 165, verticalDrift: -26, rotateDeg: -120, durationMs: 3500, delayMs: 550, maxOpacity: 0.95 },
  { id: 16, side: 'right', kind: 'chilli', xRatio: 0.90, yRatio: 0.40, size: 21, inwardDistance: 150, verticalDrift: 30, rotateDeg: -145, durationMs: 3700, delayMs: 250, maxOpacity: 0.95 },
  { id: 17, side: 'right', kind: 'turmeric', xRatio: 0.92, yRatio: 0.50, size: 16, inwardDistance: 175, verticalDrift: -30, rotateDeg: -35, durationMs: 3200, delayMs: 750, maxOpacity: 0.95 },
  { id: 18, side: 'right', kind: 'peppercorn', xRatio: 0.85, yRatio: 0.60, size: 18, inwardDistance: 145, verticalDrift: 28, rotateDeg: -95, durationMs: 4500, delayMs: 350, maxOpacity: 0.95 },
  { id: 19, side: 'right', kind: 'herb', xRatio: 0.87, yRatio: 0.72, size: 35, inwardDistance: 150, verticalDrift: -36, rotateDeg: 75, durationMs: 4700, delayMs: 650, maxOpacity: 0.95 },
  { id: 20, side: 'right', kind: 'ember', xRatio: 0.89, yRatio: 0.35, size: 26, inwardDistance: 180, verticalDrift: 18, rotateDeg: -20, durationMs: 2850, delayMs: 950, maxOpacity: 0.95 },
  { id: 21, side: 'right', kind: 'sesame', xRatio: 0.83, yRatio: 0.46, size: 15, inwardDistance: 160, verticalDrift: -22, rotateDeg: -105, durationMs: 3600, delayMs: 1150, maxOpacity: 0.94 },
  { id: 22, side: 'right', kind: 'turmeric', xRatio: 0.91, yRatio: 0.24, size: 14, inwardDistance: 155, verticalDrift: 24, rotateDeg: -30, durationMs: 3150, delayMs: 450, maxOpacity: 0.92 },
  { id: 23, side: 'right', kind: 'chilli', xRatio: 0.84, yRatio: 0.67, size: 20, inwardDistance: 135, verticalDrift: -28, rotateDeg: -125, durationMs: 3900, delayMs: 50, maxOpacity: 0.92 },
  { id: 24, side: 'right', kind: 'sesame', xRatio: 0.88, yRatio: 0.79, size: 16, inwardDistance: 145, verticalDrift: -30, rotateDeg: -80, durationMs: 3750, delayMs: 850, maxOpacity: 0.94 },
  { id: 25, side: 'right', kind: 'peppercorn', xRatio: 0.90, yRatio: 0.55, size: 15, inwardDistance: 165, verticalDrift: 22, rotateDeg: -130, durationMs: 4050, delayMs: 1050, maxOpacity: 0.92 },
  { id: 26, side: 'right', kind: 'ember', xRatio: 0.86, yRatio: 0.62, size: 24, inwardDistance: 170, verticalDrift: -24, rotateDeg: -18, durationMs: 2950, delayMs: 300, maxOpacity: 0.95 },
];

const IngredientGlyph: React.FC<{ kind: IngredientKind; size: number }> = ({
  kind,
  size,
}) => {
  switch (kind) {
    case 'turmeric':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16">
          <Circle cx="8" cy="8" r="6.5" fill="#F59E0B" />
          <Circle cx="6.2" cy="6.2" r="2.8" fill="#FEF08A" />
        </Svg>
      );
    case 'chilli':
      return (
        <Svg width={size} height={size} viewBox="0 0 20 20">
          <Path
            d="M3 14 C6 5, 13 3, 18 7 C15 13, 9 17, 3 14 Z"
            fill="#EF4444"
          />
          <Path
            d="M7 10 C10 7.5, 13 7.5, 15 8.5"
            stroke="#FECACA"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'peppercorn':
      return (
        <Svg width={size} height={size} viewBox="0 0 18 18">
          <Circle cx="9" cy="9" r="7.2" fill="#292524" stroke="#78716C" strokeWidth="1.2" />
          <Circle cx="6.5" cy="6.2" r="2.4" fill="#A8A29E" opacity={0.85} />
        </Svg>
      );
    case 'herb':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Path
            d="M2 23 C8 12, 16 5, 26 3 C23 13, 15 21, 2 23 Z"
            fill="#65A30D"
          />
          <Path
            d="M5 20 C11 14, 17 8, 24 5"
            stroke="#D9F99D"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'sesame':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16">
          <Ellipse cx="8" cy="8" rx="6" ry="3.5" fill="#FDE68A" />
          <Ellipse cx="6.8" cy="7" rx="2.8" ry="1.4" fill="#FFFBEB" />
        </Svg>
      );
    case 'ember':
      return (
        <Svg width={size} height={size * 0.45} viewBox="0 0 24 10">
          <Ellipse cx="12" cy="5" rx="11" ry="2.5" fill="#FB923C" />
          <Ellipse cx="12" cy="5" rx="6" ry="1.4" fill="#FEF08A" />
        </Svg>
      );
  }
};

export const CinematicSpiceBackground: React.FC = () => {
  const { width, height } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);

  const isCompactWidth = width < 375;
  const isLandscape = width > height;
  const sideLayerWidth = Math.min(width * (isLandscape ? 0.44 : 0.56), 440);
  const sideLayerHeight = height + 48;
  const sideOffset = isCompactWidth ? -28 : -20;
  const travelScale = Math.min(1.15, Math.max(0.75, width / 390));

  const particleAnims = useMemo(
    () => PARTICLE_SPECS.map(() => new Animated.Value(0)),
    []
  );
  const swirlAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => {
        setReduceMotion(enabled);
      }
    );

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      particleAnims.forEach((v) => v.setValue(0.45));
      swirlAnim.setValue(0.5);
      return;
    }

    const loops = PARTICLE_SPECS.map((spec, idx) => {
      const anim = particleAnims[idx];
      anim.setValue(0);
      return Animated.loop(
        Animated.sequence([
          Animated.delay(spec.delayMs),
          Animated.timing(anim, {
            toValue: 1,
            duration: spec.durationMs,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ])
      );
    });

    const swirlLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(swirlAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(swirlAnim, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    loops.forEach((l) => l.start());
    swirlLoop.start();

    return () => {
      loops.forEach((l) => l.stop());
      swirlLoop.stop();
    };
  }, [reduceMotion, particleAnims, swirlAnim]);

  const leftSwirlX = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-22, 26],
  });
  const rightSwirlX = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [22, -26],
  });
  const swirlScale = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.08],
  });
  const leftRotate = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-3.5deg', '3.5deg'],
  });
  const rightRotate = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['3.5deg', '-3.5deg'],
  });
  const floatY = swirlAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, -18],
  });

  return (
    <View style={styles.root} pointerEvents="none">
      {/* Crisp deep black backdrop */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050403' }]} />

      {/* Warm golden-amber side glow */}
      <LinearGradient
        colors={['rgba(245, 158, 11, 0.22)', 'rgba(217, 119, 6, 0.08)', 'transparent']}
        start={{ x: 0, y: 0.65 }}
        end={{ x: 0.55, y: 0.4 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(251, 191, 36, 0.22)', 'rgba(217, 119, 6, 0.08)', 'transparent']}
        start={{ x: 1, y: 0.6 }}
        end={{ x: 0.45, y: 0.4 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Animated photographic spice explosion layers (full height, seamless feathered edges) */}
      <Animated.View
        style={[
          styles.photoSpiceLeft,
          {
            left: sideOffset,
            width: sideLayerWidth,
            height: sideLayerHeight,
            top: -24,
            transform: [
              { translateX: leftSwirlX },
              { translateY: floatY },
              { scale: swirlScale },
              { rotate: leftRotate },
            ],
          },
        ]}
      >
        <Image
          source={SPICE_LEFT_LAYER}
          style={styles.photoSpiceImage}
          resizeMode="stretch"
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.photoSpiceRight,
          {
            right: sideOffset,
            width: sideLayerWidth,
            height: sideLayerHeight,
            top: -24,
            transform: [
              { translateX: rightSwirlX },
              { translateY: floatY },
              { scale: swirlScale },
              { rotate: rightRotate },
            ],
          },
        ]}
      >
        <Image
          source={SPICE_RIGHT_LAYER}
          style={styles.photoSpiceImage}
          resizeMode="stretch"
        />
      </Animated.View>

      {/* Vibrant floating spices, herbs, peppercorns, chilli flakes & golden embers */}
      {PARTICLE_SPECS.map((spec, idx) => {
        const anim = particleAnims[idx];
        const dir = spec.side === 'left' ? 1 : -1;

        const translateX = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, dir * Math.min(spec.inwardDistance * travelScale, width * 0.4)],
        });
        const translateY = anim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, spec.verticalDrift * 0.6, spec.verticalDrift],
        });
        const rotate = anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${spec.rotateDeg}deg`],
        });
        const scale = anim.interpolate({
          inputRange: [0, 0.4, 1],
          outputRange: [0.65, 1.12, 0.85],
        });
        const opacity = anim.interpolate({
          inputRange: [0, 0.12, 0.82, 1],
          outputRange: [0, spec.maxOpacity, spec.maxOpacity * 0.85, 0],
        });

        return (
          <Animated.View
            key={spec.id}
            style={{
              position: 'absolute',
              left: width * spec.xRatio,
              top: height * spec.yRatio,
              opacity,
              transform: [{ translateX }, { translateY }, { rotate }, { scale }],
            }}
          >
            <IngredientGlyph kind={spec.kind} size={spec.size} />
          </Animated.View>
        );
      })}

      {/* Light bottom-only readability scrim under buttons (leaves spices bright & crisp) */}
      <LinearGradient
        colors={['transparent', 'transparent', 'rgba(5, 4, 3, 0.55)']}
        locations={[0, 0.65, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: '#050403',
  },
  photoSpiceLeft: {
    position: 'absolute',
    opacity: 1,
  },
  photoSpiceRight: {
    position: 'absolute',
    opacity: 1,
  },
  photoSpiceImage: {
    width: '100%',
    height: '100%',
  },
});
