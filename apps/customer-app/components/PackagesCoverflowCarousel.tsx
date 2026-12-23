import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';

export interface PackageCarouselItem {
  key: string;
  title: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  tint: string;
  color: string;
  image: ImageSourcePropType;
  fallbackBg?: string;
}

interface Props {
  items: PackageCarouselItem[];
  onSelect: (item: PackageCarouselItem) => void;
  onOpenMenu: () => void;
}

const AUTOPLAY_INTERVAL_MS = 3000;
const TRANSITION_DURATION_MS = 800;

function getSignedSlot(index: number, center: number, total: number): number {
  let diff = (((index - center) % total) + total) % total;
  if (diff > total / 2) diff -= total;
  return diff;
}

export const PackagesCoverflowCarousel: React.FC<Props> = ({
  items,
  onSelect,
  onOpenMenu,
}) => {
  const total = items.length;
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState<number>(Math.max(280, windowWidth - 32));

  const effectiveWidth = containerWidth || windowWidth - 32;
  const isDesktop = effectiveWidth >= 860;
  const isTablet = effectiveWidth >= 560 && effectiveWidth < 860;

  // Responsive card proportions & 3D perspective geometry
  const cardWidth = isDesktop ? 136 : isTablet ? 124 : 116;
  const cardHeight = isDesktop ? 148 : isTablet ? 136 : 128;
  const slotSpacing = isDesktop ? 142 : isTablet ? 120 : 100;
  const sideAngleDeg = isDesktop ? 15 : isTablet ? 13 : 11;
  const farAngleDeg = isDesktop ? 23 : isTablet ? 19 : 16;
  const stageHeight = cardHeight + 24;

  const [{ current, prev }, setSlideState] = useState({ current: 0, prev: 0 });
  const currentRef = useRef(0);

  const [isPaused, setIsPaused] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const animProgress = useRef(new Animated.Value(1)).current;

  // Respect system prefers-reduced-motion setting
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const stepToIndex = useCallback(
    (nextIndexRaw: number) => {
      if (total <= 1) return;
      const nextIndex = ((nextIndexRaw % total) + total) % total;
      const prevIndex = currentRef.current;
      if (nextIndex === prevIndex) return;

      currentRef.current = nextIndex;
      setSlideState({ current: nextIndex, prev: prevIndex });
    },
    [total]
  );

  const goNext = useCallback(() => {
    stepToIndex(currentRef.current + 1);
  }, [stepToIndex]);

  const goPrev = useCallback(() => {
    stepToIndex(currentRef.current - 1);
  }, [stepToIndex]);

  // Run smooth 800ms cubic-bezier coverflow transition on index change
  useEffect(() => {
    if (current === prev) {
      animProgress.setValue(1);
      return;
    }

    animProgress.stopAnimation();
    animProgress.setValue(0);

    Animated.timing(animProgress, {
      toValue: 1,
      duration: reduceMotion ? 0 : TRANSITION_DURATION_MS,
      easing: Easing.bezier(0.25, 0.8, 0.25, 1),
      useNativeDriver: true,
    }).start();
  }, [current, prev, reduceMotion, animProgress]);

  // Infinite right-to-left autoplay every 3 seconds; resets cleanly after manual interaction
  useEffect(() => {
    if (isPaused || reduceMotion || total <= 1) return;

    const timer = setInterval(() => {
      goNext();
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isPaused, reduceMotion, total, current, goNext]);

  // Keyboard navigation support on Web (ArrowLeft / ArrowRight)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKeyDown = (e: { key?: string }) => {
      if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown as any);
    return () => window.removeEventListener('keydown', handleKeyDown as any);
  }, [goNext, goPrev]);

  // Touch / swipe gesture support without blocking vertical scroll or card taps
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
        onPanResponderGrant: () => {
          setIsPaused(true);
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx < -26) {
            goNext();
          } else if (gesture.dx > 26) {
            goPrev();
          }
          setIsPaused(false);
        },
        onPanResponderTerminate: () => {
          setIsPaused(false);
        },
      }),
    [goNext, goPrev]
  );

  const slotScale = (slot: number) => {
    const abs = Math.abs(slot);
    if (abs === 0) return 1;
    if (abs === 1) return 0.88;
    return 0.76;
  };

  const slotOpacity = (slot: number) => {
    const abs = Math.abs(slot);
    if (abs === 0) return 1;
    if (abs === 1) return 0.92;
    return isDesktop ? 0.72 : isTablet ? 0.56 : 0.42;
  };

  const slotAngle = (slot: number) => {
    if (slot === 0) return 0;
    if (slot === -1) return sideAngleDeg;
    if (slot === 1) return -sideAngleDeg;
    return slot < 0 ? farAngleDeg : -farAngleDeg;
  };

  const webHoverProps: Record<string, unknown> =
    Platform.OS === 'web'
      ? {
          onMouseEnter: () => setIsPaused(true),
          onMouseLeave: () => {
            setIsPaused(false);
            setHoveredKey(null);
          },
        }
      : {};

  const web3DStyle: Record<string, unknown> =
    Platform.OS === 'web'
      ? {
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }
      : {};

  return (
    <View
      style={styles.section}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - containerWidth) > 2) {
          setContainerWidth(w);
        }
      }}
      {...(webHoverProps as any)}
    >
      {/* Header Row (preserved identically) */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Zisti Packages & Meal Pass</Text>
        <TouchableOpacity onPress={onOpenMenu}>
          <Text style={styles.openMenuText}>Open Menu</Text>
        </TouchableOpacity>
      </View>

      {/* 3D Coverflow Stage */}
      <View
        style={[styles.stage, { height: stageHeight }, web3DStyle as any]}
        {...panResponder.panHandlers}
      >
        {items.map((pkg, idx) => {
          const startSlot = getSignedSlot(idx, prev, total);
          const endSlot = getSignedSlot(idx, current, total);
          const isActive = endSlot === 0;
          const isAdjacentOrActive = Math.abs(endSlot) <= 2;
          const isWrapping = Math.abs(endSlot - startSlot) > 2;
          const isHovered = hoveredKey === pkg.key;

          let translateX: Animated.AnimatedInterpolation<number>;
          let scale: Animated.AnimatedInterpolation<number>;
          let opacity: Animated.AnimatedInterpolation<number>;
          let rotateY: Animated.AnimatedInterpolation<string>;

          if (isWrapping) {
            const outEdge = startSlot < 0 ? -slotSpacing * 2.25 : slotSpacing * 2.25;
            const inEdge = endSlot < 0 ? -slotSpacing * 2.25 : slotSpacing * 2.25;

            translateX = animProgress.interpolate({
              inputRange: [0, 0.42, 0.58, 1],
              outputRange: [startSlot * slotSpacing, outEdge, inEdge, endSlot * slotSpacing],
            });
            scale = animProgress.interpolate({
              inputRange: [0, 0.42, 0.58, 1],
              outputRange: [slotScale(startSlot), 0.64, 0.64, slotScale(endSlot)],
            });
            opacity = animProgress.interpolate({
              inputRange: [0, 0.4, 0.6, 1],
              outputRange: [slotOpacity(startSlot), 0, 0, slotOpacity(endSlot)],
            });
            rotateY = animProgress.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [
                `${slotAngle(startSlot)}deg`,
                `${slotAngle(endSlot)}deg`,
                `${slotAngle(endSlot)}deg`,
              ],
            });
          } else {
            translateX = animProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [startSlot * slotSpacing, endSlot * slotSpacing],
            });
            scale = animProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [slotScale(startSlot), slotScale(endSlot)],
            });
            opacity = animProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [slotOpacity(startSlot), slotOpacity(endSlot)],
            });
            rotateY = animProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [`${slotAngle(startSlot)}deg`, `${slotAngle(endSlot)}deg`],
            });
          }

          const absEnd = Math.abs(endSlot);
          const zOrder = isWrapping ? 1 : absEnd === 0 ? 30 : absEnd === 1 ? 20 : 10;

          const cardHoverProps: Record<string, unknown> =
            Platform.OS === 'web'
              ? {
                  onMouseEnter: () => setHoveredKey(pkg.key),
                  onMouseLeave: () => setHoveredKey((k) => (k === pkg.key ? null : k)),
                }
              : {};

          const imgScale = isHovered ? 1.07 : isActive ? 1.03 : 1;

          return (
            <Animated.View
              key={pkg.key}
              style={[
                styles.cardSlot,
                {
                  width: cardWidth,
                  height: cardHeight,
                  zIndex: zOrder,
                  opacity,
                  transform: [
                    { perspective: 900 },
                    { translateX },
                    { scale },
                    { rotateY },
                  ],
                },
                web3DStyle as any,
              ]}
              {...(cardHoverProps as any)}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => onSelect(pkg)}
                style={[
                  styles.pkgCard,
                  { backgroundColor: pkg.fallbackBg || '#2D1E1B' },
                  isActive ? styles.pkgCardActive : styles.pkgCardSide,
                ]}
              >
                {/* Cinematic Indian Food Background Photography */}
                {(isAdjacentOrActive || isWrapping) && (
                  <View
                    style={[
                      styles.bgImageWrapper,
                      { transform: [{ scale: imgScale }] },
                    ]}
                    pointerEvents="none"
                  >
                    <Image
                      source={pkg.image}
                      style={styles.bgImage}
                      resizeMode="cover"
                      fadeDuration={150}
                    />
                  </View>
                )}

                {/* Subtle Dark Gradient Overlay preserving food visibility + crisp text readability */}
                <LinearGradient
                  colors={[
                    'rgba(15, 23, 42, 0.14)',
                    'rgba(15, 23, 42, 0.42)',
                    'rgba(15, 23, 42, 0.86)',
                  ]}
                  locations={[0, 0.48, 1]}
                  style={styles.gradientOverlay}
                  pointerEvents="none"
                />

                {/* Top Accent Icon Badge */}
                <View style={[styles.pkgIconCircle, { backgroundColor: pkg.tint }]}>
                  <Ionicons name={pkg.icon} size={18} color={pkg.color} />
                </View>

                {/* Bottom Preserved Title & Promotional Badge */}
                <View style={styles.cardFooter}>
                  <Text style={styles.pkgQuickTitle} numberOfLines={2}>
                    {pkg.title}
                  </Text>
                  <View style={[styles.pkgTagPill, { backgroundColor: pkg.tint }]}>
                    <Text style={[styles.pkgTagText, { color: pkg.color }]} numberOfLines={1}>
                      {pkg.tag}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </Animated.View>
          );
        })}

        {/* Subtle Previous / Next Navigation Arrows */}
        <TouchableOpacity
          onPress={goPrev}
          style={[styles.arrowBtn, styles.arrowLeft]}
          accessibilityLabel="Previous package"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={goNext}
          style={[styles.arrowBtn, styles.arrowRight]}
          accessibilityLabel="Next package"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Subtle Pagination Dots */}
      <View style={styles.dotsRow}>
        {items.map((pkg, idx) => {
          const selected = idx === current;
          return (
            <TouchableOpacity
              key={pkg.key}
              onPress={() => stepToIndex(idx)}
              accessibilityLabel={`Show ${pkg.title.replace('\n', ' ')}`}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            >
              <View style={[styles.dot, selected && styles.dotActive]} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    marginBottom: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  openMenuText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  stage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  cardSlot: {
    position: 'absolute',
    backfaceVisibility: 'hidden',
  },
  pkgCard: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  pkgCardActive: {
    borderColor: 'rgba(255,255,255,0.45)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 7,
  },
  pkgCardSide: {
    borderColor: 'rgba(255,255,255,0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  bgImageWrapper: {
    ...StyleSheet.absoluteFill,
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
  },
  pkgIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  cardFooter: {
    width: '100%',
  },
  pkgQuickTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 15.5,
    marginBottom: 6,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  pkgTagPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  pkgTagText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  arrowBtn: {
    position: 'absolute',
    zIndex: 40,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 4,
  },
  arrowLeft: {
    left: 2,
  },
  arrowRight: {
    right: 2,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },
  dotActive: {
    width: 16,
    backgroundColor: COLORS.primary,
  },
});
