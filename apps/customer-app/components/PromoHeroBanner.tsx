import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  ImageSourcePropType,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MOCK_COUPONS } from '@zisti/shared';

export interface PromoSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  conditions: string;
  ctaLabel: string;
  targetRoute: string;
  image: ImageSourcePropType;
  isActive?: boolean;
  expiresAt?: string;
}

interface Props {
  onSelectOffer: (targetRoute: string) => void;
  promotions?: PromoSlide[];
}

const FADE_DURATION_MS = 450;
const SLIDE_INTERVAL_MS = 4500;

const PRODUCTION_DISCOVERY_SLIDE: PromoSlide = {
  id: 'fresh-discovery',
  badge: 'FRESH DAILY',
  title: 'Fresh Indian Meals',
  subtitle: 'Prepared hot by local kitchens',
  conditions: 'Explore restaurant menus, thalis & meal boxes near you',
  ctaLabel: 'Explore Menus',
  targetRoute: '/(tabs)/search',
  image: require('../assets/packages/sunday-zisti.jpg'),
  isActive: true,
};

function getEligibleDevSlides(): PromoSlide[] {
  return [
    {
      id: MOCK_COUPONS[0]?.code || 'ZISTI50',
      badge: 'LIMITED OFFER',
      title: 'Flat 50% OFF',
      subtitle: 'on your first order',
      conditions: `Code ${MOCK_COUPONS[0]?.code || 'ZISTI50'} • Min order ₹${MOCK_COUPONS[0]?.minOrderValue || 199} • Up to ₹${MOCK_COUPONS[0]?.maxDiscount || 150}`,
      ctaLabel: 'Order Now',
      targetRoute: '/restaurant/rest-1',
      image: require('../assets/packages/sunday-zisti.jpg'),
      isActive: true,
    },
    {
      id: MOCK_COUPONS[1]?.code || 'SAVE100',
      badge: 'PARTY SPECIAL',
      title: 'Flat ₹100 OFF',
      subtitle: 'on biryani & party orders',
      conditions: `Code ${MOCK_COUPONS[1]?.code || 'SAVE100'} • Min order ₹${MOCK_COUPONS[1]?.minOrderValue || 499}`,
      ctaLabel: 'Explore Menu',
      targetRoute: '/restaurant/rest-2',
      image: require('../assets/packages/mini-party.jpg'),
      isActive: true,
    },
    {
      id: MOCK_COUPONS[2]?.code || 'FREEDEL',
      badge: 'FREE DELIVERY',
      title: '₹0 Delivery Fee',
      subtitle: 'on hot South & North meals',
      conditions: `Code ${MOCK_COUPONS[2]?.code || 'FREEDEL'} • Orders above ₹${MOCK_COUPONS[2]?.minOrderValue || 149}`,
      ctaLabel: 'Order Fresh',
      targetRoute: '/restaurant/rest-4',
      image: require('../assets/packages/monthly-lunch.jpg'),
      isActive: true,
    },
  ];
}

function filterActiveUnexpiredSlides(slides: PromoSlide[], nowMs: number = Date.now()): PromoSlide[] {
  return slides.filter((s) => {
    if (s.isActive === false) return false;
    if (s.expiresAt) {
      const exp = Date.parse(s.expiresAt);
      if (Number.isNaN(exp) || exp <= nowMs) return false;
    }
    return true;
  });
}

export const PromoHeroBanner: React.FC<Props> = ({ onSelectOffer, promotions }) => {
  const { width: screenWidth } = useWindowDimensions();
  const isCompact = screenWidth <= 375;
  const isMedium = screenWidth > 375 && screenWidth <= 410;

  const configuredSlides =
    promotions && promotions.length > 0
      ? filterActiveUnexpiredSlides(promotions)
      : __DEV__
        ? getEligibleDevSlides()
        : [];
  const slides = configuredSlides.length > 0 ? configuredSlides : [PRODUCTION_DISCOVERY_SLIDE];

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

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

  const switchSlide = (nextIdx: number) => {
    if (nextIdx === activeIndex) return;
    if (reduceMotion) {
      setActiveIndex(nextIdx);
      fadeAnim.setValue(1);
      return;
    }

    fadeAnim.stopAnimation();
    fadeAnim.setValue(0.35);
    setActiveIndex(nextIdx);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: FADE_DURATION_MS,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    if (isPaused || reduceMotion || slides.length <= 1) return;
    const timer = setInterval(() => {
      switchSlide((activeIndex + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [activeIndex, isPaused, reduceMotion, slides.length]);

  const safeIndex = activeIndex < slides.length ? activeIndex : 0;
  const slide = slides[safeIndex];

  const webHoverProps: Record<string, unknown> =
    Platform.OS === 'web'
      ? {
          onMouseEnter: () => setIsPaused(true),
          onMouseLeave: () => setIsPaused(false),
        }
      : {};

  return (
    <View style={styles.wrapper} {...(webHoverProps as any)}>
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.94}
        onPress={() => onSelectOffer(slide.targetRoute)}
        onPressIn={() => setIsPaused(true)}
        onPressOut={() => setIsPaused(false)}
        accessibilityRole="button"
        accessibilityLabel={`${slide.title} ${slide.subtitle}. ${slide.conditions}`}
      >
        {/* Left Clean Light Editorial Content */}
        <Animated.View
          style={[
            styles.textPanel,
            isCompact && styles.textPanelCompact,
            { opacity: fadeAnim },
          ]}
        >
          <View style={styles.topAccentRow}>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>{slide.badge}</Text>
            </View>
          </View>

          <View style={styles.copyCenterGroup}>
            <Text
              style={[
                styles.title,
                isCompact
                  ? styles.titleCompact
                  : isMedium
                    ? styles.titleMedium
                    : null,
              ]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {slide.title}
            </Text>
            <Text
              style={[styles.subtitle, isCompact && styles.subtitleCompact]}
              numberOfLines={2}
            >
              {slide.subtitle}
            </Text>
            <Text
              style={[styles.conditions, isCompact && styles.conditionsCompact]}
              numberOfLines={2}
            >
              {slide.conditions}
            </Text>
          </View>

          <View style={styles.ctaRow}>
            <View style={styles.ctaBtn}>
              <Text style={styles.ctaText}>{slide.ctaLabel}</Text>
              <Ionicons name="arrow-forward" size={12} color="#FFFFFF" style={{ marginLeft: 5 }} />
            </View>

            {/* Compact Slide Dots */}
            {slides.length > 1 && (
              <View style={styles.dotsRow}>
                {slides.map((s, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        switchSlide(idx);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                      accessibilityLabel={`Show offer ${s.title}`}
                    >
                      <View style={[styles.dot, isCurrent && styles.dotActive]} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </Animated.View>

        {/* Right Local Indian Food Photography */}
        <Animated.View
          style={[
            styles.imageFrame,
            isCompact && styles.imageFrameCompact,
            { opacity: fadeAnim },
          ]}
          pointerEvents="none"
        >
          <Image source={slide.image} style={styles.foodImage} resizeMode="cover" fadeDuration={200} />
          <LinearGradient
            colors={['#FFFFFF', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.24, y: 0.5 }}
            style={styles.edgeBlend}
          />
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
};

const BANNER_HEIGHT = 204;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    height: BANNER_HEIGHT,
    marginBottom: 14,
  },
  card: {
    flexDirection: 'row',
    width: '100%',
    height: BANNER_HEIGHT,
    maxHeight: BANNER_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  textPanel: {
    width: '58%',
    height: BANNER_HEIGHT,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 10,
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    zIndex: 2,
  },
  textPanelCompact: {
    width: '62%',
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 6,
  },
  topAccentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  copyCenterGroup: {
    justifyContent: 'center',
    paddingVertical: 4,
  },
  badgePill: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: COLORS.primary,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    color: '#0F172A',
    fontSize: 21,
    lineHeight: 25,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  titleMedium: {
    fontSize: 19,
    lineHeight: 23,
  },
  titleCompact: {
    fontSize: 17.5,
    lineHeight: 21,
  },
  subtitle: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    marginTop: 2,
  },
  subtitleCompact: {
    fontSize: 12,
    lineHeight: 16,
  },
  conditions: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
    marginTop: 5,
  },
  conditionsCompact: {
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 4,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ctaBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
  },
  dotActive: {
    width: 15,
    backgroundColor: COLORS.primary,
  },
  imageFrame: {
    width: '42%',
    height: BANNER_HEIGHT,
    backgroundColor: '#FFF7ED',
    position: 'relative',
    overflow: 'hidden',
  },
  imageFrameCompact: {
    width: '38%',
  },
  foodImage: {
    width: '100%',
    height: BANNER_HEIGHT,
  },
  edgeBlend: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
