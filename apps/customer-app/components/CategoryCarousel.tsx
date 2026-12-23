import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  FlatList,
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
import { COLORS } from '@zisti/shared';

export interface FoodCategoryItem {
  id: string;
  name: string;
  slug?: string;
  icon: string;
}

interface Props {
  categories: FoodCategoryItem[];
  selectedCategory: string | null;
  onSelectCategory: (categoryName: string) => void;
}

// Individual transparent-background WebP food assets (distinct per category)
const CATEGORY_3D_ASSETS: Record<string, ImageSourcePropType> = {
  biryani: require('../assets/categories/biryani.webp'),
  'north-indian': require('../assets/categories/north-indian.webp'),
  'south-indian': require('../assets/categories/south-indian.webp'),
  chinese: require('../assets/categories/chinese.webp'),
  rolls: require('../assets/categories/rolls.webp'),
  pizza: require('../assets/categories/pizza.webp'),
  burgers: require('../assets/categories/burgers.webp'),
  momos: require('../assets/categories/momos.webp'),
  snacks: require('../assets/categories/snacks.webp'),
  starters: require('../assets/categories/starters.webp'),
  thalis: require('../assets/categories/thalis.webp'),
  'healthy-food': require('../assets/categories/healthy-food.webp'),
  tandoori: require('../assets/categories/tandoori.webp'),
  desserts: require('../assets/categories/desserts.webp'),
  beverages: require('../assets/categories/beverages.webp'),
  breads: require('../assets/categories/breads.webp'),
  seafood: require('../assets/categories/seafood.webp'),
};

interface TileProps {
  item: FoodCategoryItem;
  index: number;
  isSelected: boolean;
  circleSize: number;
  itemWidth: number;
  reduceMotion: boolean;
  onSelect: (name: string) => void;
}

const CategoryCircleTile: React.FC<TileProps> = React.memo(
  ({ item, index, isSelected, circleSize, itemWidth, reduceMotion, onSelect }) => {
    const slug = item.slug || item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const asset = CATEGORY_3D_ASSETS[slug];

    const [isHovered, setIsHovered] = useState(false);

    // Individual smooth floating phase (8-10px travel, 3.2-3.8s period, +-5deg tilt)
    const floatPhase = useRef(new Animated.Value(0)).current;
    const hoverSpring = useRef(new Animated.Value(0)).current;
    const ringSpin = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      if (reduceMotion) {
        floatPhase.setValue(0);
        return;
      }

      const duration = 3100 + (index % 4) * 260; // 3.1s - 3.88s
      const initialDelay = (index % 5) * 320;
      const startDirection = index % 2 === 0 ? 1 : -1;

      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatPhase, {
            toValue: startDirection,
            duration: duration / 2,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(floatPhase, {
            toValue: -startDirection,
            duration: duration / 2,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

      const timer = setTimeout(() => {
        loop.start();
      }, initialDelay);

      return () => {
        clearTimeout(timer);
        loop.stop();
      };
    }, [index, reduceMotion, floatPhase]);

    useEffect(() => {
      Animated.spring(hoverSpring, {
        toValue: isHovered ? 1 : 0,
        friction: 6,
        tension: 120,
        useNativeDriver: true,
      }).start();
    }, [isHovered, hoverSpring]);

    useEffect(() => {
      if (!isSelected || reduceMotion) {
        ringSpin.setValue(0);
        return;
      }
      const spin = Animated.loop(
        Animated.timing(ringSpin, {
          toValue: 1,
          duration: 3600,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      spin.start();
      return () => spin.stop();
    }, [isSelected, reduceMotion, ringSpin]);

    const floatY = floatPhase.interpolate({
      inputRange: [-1, 1],
      outputRange: [-5, 5], // 10px vertical range
    });

    const floatRotate = floatPhase.interpolate({
      inputRange: [-1, 1],
      outputRange: ['-5deg', '5deg'],
    });

    const imgScale = hoverSpring.interpolate({
      inputRange: [0, 1],
      outputRange: [isSelected ? 1.08 : 1, 1.12],
    });

    const containerScale = hoverSpring.interpolate({
      inputRange: [0, 1],
      outputRange: [isSelected ? 1.04 : 1, 1.06],
    });

    const hoverTiltY = hoverSpring.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '6deg'],
    });

    const ringRotate = ringSpin.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '360deg'],
    });

    const webHoverProps: Record<string, unknown> =
      Platform.OS === 'web'
        ? {
            onMouseEnter: () => setIsHovered(true),
            onMouseLeave: () => setIsHovered(false),
          }
        : {};

    const ringSize = circleSize + 8;

    return (
      <TouchableOpacity
        style={[styles.tileButton, { width: itemWidth }]}
        activeOpacity={0.88}
        onPress={() => onSelect(item.name)}
        onPressIn={() => setIsHovered(true)}
        onPressOut={() => setIsHovered(false)}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={`${item.name} category`}
        {...(webHoverProps as any)}
      >
        <View style={[styles.ringAnchor, { width: ringSize, height: ringSize }]}>
          {/* Animated Red Gradient Selection Ring */}
          {isSelected && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.selectedRingWrap,
                {
                  width: ringSize,
                  height: ringSize,
                  borderRadius: ringSize / 2,
                  transform: [{ rotate: ringRotate }],
                },
              ]}
            >
              <LinearGradient
                colors={['#E23744', '#FB7185', '#F97316', '#E23744']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: ringSize,
                  height: ringSize,
                  borderRadius: ringSize / 2,
                }}
              />
            </Animated.View>
          )}

          {/* White Circular Container with Soft Shadow & Hover Scale/Tilt */}
          <Animated.View
            style={[
              styles.circleContainer,
              {
                width: circleSize,
                height: circleSize,
                borderRadius: circleSize / 2,
                backgroundColor: isSelected ? '#FFF1F2' : '#FFFFFF',
                borderColor: isSelected
                  ? 'transparent'
                  : isHovered
                  ? '#FCA5A5'
                  : '#EEEEEE',
                transform: [
                  { perspective: 500 },
                  { scale: containerScale },
                  { rotateY: hoverTiltY },
                ],
              },
              isHovered && styles.circleHoveredShadow,
            ]}
          >
            {/* Floating 3D Food Illustration */}
            <Animated.View
              style={{
                width: circleSize * 0.86,
                height: circleSize * 0.86,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [
                  { translateY: floatY },
                  { rotate: floatRotate },
                  { scale: imgScale },
                ],
              }}
            >
              {asset ? (
                <Image
                  source={asset}
                  style={{
                    width: circleSize * 0.82,
                    height: circleSize * 0.82,
                  }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={[
                    styles.pendingDishSphere,
                    {
                      width: circleSize * 0.68,
                      height: circleSize * 0.68,
                      borderRadius: (circleSize * 0.68) / 2,
                    },
                  ]}
                >
                  <Text style={styles.pendingCodeText} numberOfLines={1}>
                    {item.name.slice(0, 3).toUpperCase()}
                  </Text>
                </View>
              )}
            </Animated.View>
          </Animated.View>
        </View>

        <Text
          style={[
            styles.categoryLabel,
            (isSelected || isHovered) && styles.categoryLabelActive,
          ]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
      </TouchableOpacity>
    );
  }
);

export const CategoryCarousel: React.FC<Props> = ({
  categories,
  selectedCategory,
  onSelectCategory,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(Math.max(300, windowWidth - 32));
  const [reduceMotion, setReduceMotion] = useState(false);

  const listRef = useRef<FlatList<FoodCategoryItem>>(null);
  const scrollOffsetRef = useRef(0);

  const effectiveWidth = containerWidth || windowWidth - 32;
  const isDesktop = effectiveWidth >= 860;
  const isTablet = effectiveWidth >= 560 && effectiveWidth < 860;

  // Desktop: ~5-7 visible, Tablet: ~4-5 visible, Mobile: ~3-4 visible
  const circleSize = isDesktop ? 76 : isTablet ? 70 : 66;
  const itemWidth = isDesktop ? 98 : isTablet ? 90 : 84;
  const itemGap = isDesktop ? 14 : isTablet ? 12 : 10;
  const stepWidth = itemWidth + itemGap;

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

  const scrollBy = useCallback(
    (deltaCards: number) => {
      const maxScroll = Math.max(0, categories.length * stepWidth - effectiveWidth);
      const nextOffset = Math.max(
        0,
        Math.min(maxScroll, scrollOffsetRef.current + deltaCards * stepWidth)
      );
      scrollOffsetRef.current = nextOffset;
      listRef.current?.scrollToOffset({ offset: nextOffset, animated: !reduceMotion });
    },
    [categories.length, stepWidth, effectiveWidth, reduceMotion]
  );

  return (
    <View
      style={styles.wrapper}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - containerWidth) > 2) {
          setContainerWidth(w);
        }
      }}
    >
      <View style={styles.carouselRow}>
        {/* Left Navigation Arrow */}
        <TouchableOpacity
          onPress={() => scrollBy(-2)}
          style={[styles.navArrow, styles.navArrowLeft]}
          accessibilityLabel="Scroll categories left"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="chevron-back" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <FlatList
          ref={listRef}
          data={categories}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          initialNumToRender={7}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
          onScroll={(e) => {
            scrollOffsetRef.current = e.nativeEvent.contentOffset.x;
          }}
          scrollEventThrottle={32}
          contentContainerStyle={[
            styles.listContent,
            { gap: itemGap, paddingHorizontal: 20 },
          ]}
          renderItem={({ item, index }) => (
            <CategoryCircleTile
              item={item}
              index={index}
              isSelected={selectedCategory === item.name}
              circleSize={circleSize}
              itemWidth={itemWidth}
              reduceMotion={reduceMotion}
              onSelect={onSelectCategory}
            />
          )}
        />

        {/* Right Navigation Arrow */}
        <TouchableOpacity
          onPress={() => scrollBy(2)}
          style={[styles.navArrow, styles.navArrowRight]}
          accessibilityLabel="Scroll categories right"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 18,
    overflow: 'hidden',
  },
  carouselRow: {
    position: 'relative',
    justifyContent: 'center',
  },
  listContent: {
    paddingVertical: 10,
    alignItems: 'flex-start',
  },
  tileButton: {
    alignItems: 'center',
  },
  ringAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    position: 'relative',
  },
  selectedRingWrap: {
    position: 'absolute',
  },
  circleContainer: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    overflow: 'visible',
  },
  circleHoveredShadow: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  pendingDishSphere: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingCodeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  categoryLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  navArrow: {
    position: 'absolute',
    top: 28,
    zIndex: 20,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  navArrowLeft: {
    left: 0,
  },
  navArrowRight: {
    right: 0,
  },
});
