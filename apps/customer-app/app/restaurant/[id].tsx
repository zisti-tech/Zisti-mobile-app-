import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, Restaurant, formatINR } from '@zisti/shared';
import { useCatalogueStore } from '../../store/catalogueStore';
import { DishCard, DishCardSkeleton } from '../../components/DishCard';
import { RestaurantCardSkeleton } from '../../components/RestaurantCard';
import { FloatingCartBar } from '../../components/FloatingCartBar';
import { useCartStore } from '../../store/cartStore';
import {
  DietFilter,
  deriveMenuSections,
  findActiveCategoryAtOffset,
  getRestaurantAvailability,
} from '../../utils/restaurantMenu';
import { reviewService, type CustomerReview } from '../../services/reviewService';
import { getCustomerApiUrl } from '../../utils/apiConfig';

type DetailTab = 'Menu' | 'Reviews' | 'Info';

export default function RestaurantMenuScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [isLoading, setIsLoading] = useState(false);
  const [isMenuLoading, setIsMenuLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [activeTab, setActiveTab] = useState<DetailTab>('Menu');
  const [dietFilter, setDietFilter] = useState<DietFilter>('ALL');
  const [isFavorite, setIsFavorite] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [isReviewsLoading, setIsReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewsReloadNonce, setReviewsReloadNonce] = useState(0);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const categoryScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bodyOffsetYRef = useRef(0);
  const sectionLocalYRef = useRef<Record<string, number>>({});
  const categoryPillLayoutsRef = useRef<Record<string, { x: number; width: number }>>({});
  const stickyBarHeightRef = useRef(96);
  const programmaticScrollUntilRef = useRef(0);

  const filterAnim = useRef(new Animated.Value(0)).current;
  const activeCatAnim = useRef(new Animated.Value(1)).current;

  const { addItem, removeItem, getItemQuantity } = useCartStore();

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

  const { restaurants, restaurantsById, loadRestaurantById, loadRestaurants } =
    useCatalogueStore();

  useEffect(() => {
    if (id) {
      void loadRestaurantById(id, reloadNonce > 0);
    } else {
      void loadRestaurants(reloadNonce > 0);
    }
  }, [id, reloadNonce, loadRestaurantById, loadRestaurants]);

  // Resolve restaurant strictly from catalogue store
  const restaurant: Restaurant | null = useMemo(() => {
    if (!id) return restaurants[0] ?? null;
    return restaurantsById[id] ?? restaurants.find((r) => r.id === id) ?? null;
  }, [id, restaurants, restaurantsById]);

  const availability = useMemo(
    () =>
      restaurant
        ? getRestaurantAvailability(restaurant)
        : {
            isOpen: null,
            statusLabel: 'STATUS N/A',
            detailStatusLabel: 'Availability Unconfirmed',
            availableCount: 0,
            totalCount: 0,
          },
    [restaurant]
  );

  const menuSections = useMemo(() => {
    if (!restaurant) return [];
    return deriveMenuSections(restaurant.menuItems, restaurant.menuCategories, dietFilter);
  }, [restaurant, dietFilter]);

  const categoryNames = useMemo(
    () => menuSections.map((s) => s.category),
    [menuSections]
  );

  const [activeCategory, setActiveCategory] = useState<string | null>(
    categoryNames[0] ?? null
  );

  useEffect(() => {
    if (activeTab !== 'Reviews' || !restaurant?.id || !getCustomerApiUrl()) {
      return;
    }
    let mounted = true;
    setIsReviewsLoading(true);
    setReviewsError(null);
    void reviewService.fetchRestaurantReviews(restaurant.id).then((res) => {
      if (!mounted) return;
      setIsReviewsLoading(false);
      if (res.ok) {
        setReviews(res.data);
      } else {
        setReviewsError(res.message);
      }
    });
    return () => {
      mounted = false;
    };
  }, [activeTab, restaurant?.id, reviewsReloadNonce]);

  useEffect(() => {
    if (categoryNames.length === 0) {
      setActiveCategory(null);
      return;
    }
    if (!activeCategory || !categoryNames.includes(activeCategory)) {
      setActiveCategory(categoryNames[0]);
    }
  }, [categoryNames, activeCategory]);

  // Animate diet filter bar transitions subtly (200ms)
  const handleSelectDietFilter = useCallback(
    (nextFilter: DietFilter) => {
      if (nextFilter === dietFilter) return;
      sectionLocalYRef.current = {};
      setDietFilter(nextFilter);
      if (!reduceMotion) {
        filterAnim.setValue(0.92);
        Animated.timing(filterAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }).start();
      }
    },
    [dietFilter, reduceMotion, filterAnim]
  );

  const scrollCategoryPillIntoView = useCallback(
    (cat: string) => {
      const layout = categoryPillLayoutsRef.current[cat];
      if (layout && categoryScrollRef.current) {
        categoryScrollRef.current.scrollTo({
          x: Math.max(0, layout.x - 40),
          animated: !reduceMotion,
        });
      }
    },
    [reduceMotion]
  );

  const handlePressCategory = useCallback(
    (category: string) => {
      setActiveCategory(category);
      scrollCategoryPillIntoView(category);

      if (!reduceMotion) {
        activeCatAnim.setValue(0.94);
        Animated.timing(activeCatAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }

      const localY = sectionLocalYRef.current[category];
      if (typeof localY === 'number' && scrollViewRef.current) {
        programmaticScrollUntilRef.current = Date.now() + 450;
        const targetY = Math.max(
          0,
          bodyOffsetYRef.current + localY - stickyBarHeightRef.current - 4
        );
        scrollViewRef.current.scrollTo({ y: targetY, animated: !reduceMotion });
      }
    },
    [reduceMotion, scrollCategoryPillIntoView, activeCatAnim]
  );

  const handleVerticalScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (activeTab !== 'Menu' || categoryNames.length === 0) return;
      if (Date.now() < programmaticScrollUntilRef.current) return;

      const y = e.nativeEvent.contentOffset.y;
      const absoluteOffsets: Record<string, number> = {};
      for (const cat of categoryNames) {
        if (typeof sectionLocalYRef.current[cat] === 'number') {
          absoluteOffsets[cat] = bodyOffsetYRef.current + sectionLocalYRef.current[cat];
        }
      }
      const detected = findActiveCategoryAtOffset(
        categoryNames,
        absoluteOffsets,
        y,
        stickyBarHeightRef.current
      );
      if (detected && detected !== activeCategory) {
        setActiveCategory(detected);
        scrollCategoryPillIntoView(detected);
      }
    },
    [activeTab, categoryNames, activeCategory, scrollCategoryPillIntoView]
  );

  const handleShare = async () => {
    if (!restaurant) return;
    try {
      await Share.share({
        message: `Order from ${restaurant.name} (${restaurant.cuisines.join(', ')}) on Zisti!`,
      });
    } catch {
      // Dismissed by user
    }
  };

  const handleRetry = () => {
    setNetworkError(null);
    setIsLoading(true);
    setIsMenuLoading(true);
    setTimeout(() => {
      setReloadNonce((n) => n + 1);
      setIsLoading(false);
      setIsMenuLoading(false);
    }, 220);
  };

  // Safe Top Header Bar (prevents sticky category bar from overlapping notch/status bar)
  const renderTopBar = (titleText?: string) => (
    <View style={styles.topHeaderBar}>
      <TouchableOpacity
        style={styles.topIconBtn}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
      </TouchableOpacity>

      <Text style={styles.topBarTitle} numberOfLines={1}>
        {titleText || ''}
      </Text>

      <View style={styles.topBarActions}>
        {restaurant && (
          <>
            <TouchableOpacity
              style={styles.topIconBtn}
              onPress={() => setIsFavorite((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={isFavorite ? 'Remove favorite' : 'Favorite restaurant'}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={21}
                color={isFavorite ? COLORS.primary : COLORS.textPrimary}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.topIconBtn}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel="Share restaurant"
            >
              <Ionicons name="share-social-outline" size={21} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar style="dark" />
        {renderTopBar('Loading menu...')}
        <ScrollView contentContainerStyle={styles.stateScroll}>
          <RestaurantCardSkeleton />
          <DishCardSkeleton />
          <DishCardSkeleton />
          <DishCardSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (networkError) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar style="dark" />
        {renderTopBar('Connection Issue')}
        <View style={styles.centerStateBox}>
          <View style={styles.stateIconCircle}>
            <Ionicons name="cloud-offline-outline" size={34} color={COLORS.primary} />
          </View>
          <Text style={styles.stateTitle}>Unable to Load Restaurant</Text>
          <Text style={styles.stateMessage}>{networkError}</Text>
          <TouchableOpacity style={styles.retryPrimaryBtn} onPress={handleRetry}>
            <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.retryPrimaryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!restaurant) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar style="dark" />
        {renderTopBar('Restaurant Unavailable')}
        <View style={styles.centerStateBox}>
          <View style={styles.stateIconCircle}>
            <Ionicons name="storefront-outline" size={34} color={COLORS.primary} />
          </View>
          <Text style={styles.stateTitle}>Restaurant Unavailable</Text>
          <Text style={styles.stateMessage}>
            This restaurant could not be found or is currently not serving in the catalogue.
          </Text>
          <View style={styles.stateBtnRow}>
            <TouchableOpacity style={styles.retrySecondaryBtn} onPress={handleRetry}>
              <Text style={styles.retrySecondaryText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.retryPrimaryBtn}
              onPress={() => router.replace('/(tabs)')}
            >
              <Text style={styles.retryPrimaryText}>Browse Restaurants</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const vegCount = restaurant.menuItems.filter((i) => i.isVeg).length;
  const nonVegCount = restaurant.menuItems.filter((i) => !i.isVeg).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {renderTopBar(restaurant.name)}

      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={activeTab === 'Menu' ? [1] : undefined}
        onScroll={handleVerticalScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        contentContainerStyle={styles.scrollContent}
      >
        {/* CHILD 0: Compact Hero Image & Restaurant Summary Card + Detail Tabs */}
        <View style={styles.headerBlock}>
          <View style={styles.heroContainer}>
            <Image
              source={{ uri: restaurant.imageUrl }}
              style={styles.heroImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(15,23,42,0.05)', 'rgba(15,23,42,0.65)']}
              style={styles.heroGradient}
              pointerEvents="none"
            />

            <View style={styles.heroStatusRow}>
              {restaurant.isPureVeg ? (
                <View style={styles.pureVegChip}>
                  <Ionicons name="leaf" size={11} color="#15803D" />
                  <Text style={styles.pureVegChipText}>Pure Veg</Text>
                </View>
              ) : (
                <View />
              )}

              <View
                style={[
                  styles.openStatusPill,
                  availability.isOpen === false ? styles.closedPillBg : styles.openPillBg,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor:
                        availability.isOpen === true
                          ? '#22C55E'
                          : availability.isOpen === false
                            ? '#F87171'
                            : '#94A3B8',
                    },
                  ]}
                />
                <Text style={styles.openStatusText}>{availability.detailStatusLabel}</Text>
              </View>
            </View>
          </View>

          {/* Compact Overlapping Restaurant Card */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.restaurantName} numberOfLines={2}>
                  {restaurant.name}
                </Text>
                <Text style={styles.cuisinesText} numberOfLines={1}>
                  {restaurant.cuisines.join(' • ')}
                </Text>
              </View>

              <View style={styles.ratingBox}>
                <View style={styles.ratingTopHalf}>
                  <Ionicons name="star" size={12} color="#FFFFFF" />
                  <Text style={styles.ratingNum}>{restaurant.rating.toFixed(1)}</Text>
                </View>
                {restaurant.ratingCount ? (
                  <Text style={styles.ratingCountLabel}>{restaurant.ratingCount}</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
                <Text style={styles.metricText}>{restaurant.deliveryTimeMins}</Text>
              </View>

              {restaurant.priceForTwo > 0 && (
                <>
                  <Text style={styles.metricDot}>•</Text>
                  <Text style={styles.metricText}>
                    {formatINR(restaurant.priceForTwo)} for two
                  </Text>
                </>
              )}

              {restaurant.address?.area ? (
                <>
                  <Text style={styles.metricDot}>•</Text>
                  <Text style={styles.metricMuted} numberOfLines={1}>
                    {restaurant.address.area}
                  </Text>
                </>
              ) : null}
            </View>

            {(restaurant.featuredOffer ||
              typeof restaurant.freeDeliveryThreshold === 'number') && (
              <View style={styles.offersStrip}>
                {restaurant.featuredOffer ? (
                  <View style={styles.offerPill}>
                    <Ionicons name="pricetag" size={12} color={COLORS.primary} />
                    <Text style={styles.offerPillText} numberOfLines={1}>
                      {restaurant.featuredOffer}
                    </Text>
                  </View>
                ) : null}

                {typeof restaurant.freeDeliveryThreshold === 'number' ? (
                  <View style={styles.freeDelPill}>
                    <Ionicons name="bicycle-outline" size={13} color="#059669" />
                    <Text style={styles.freeDelPillText}>
                      Free delivery above {formatINR(restaurant.freeDeliveryThreshold)}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          {/* Menu / Reviews / Info Tabs */}
          <View style={styles.tabBar}>
            {(['Menu', 'Reviews', 'Info'] as const).map((tab) => {
              const isSelected = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.tabBtn, isSelected && styles.tabBtnActive]}
                  onPress={() => setActiveTab(tab)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.tabLabel, isSelected && styles.tabLabelActive]}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* CHILD 1: Sticky Menu Controls (Diet Filters + Horizontal Menu Categories) */}
        {activeTab === 'Menu' ? (
          <View
            style={styles.stickyMenuNav}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              if (h > 0) stickyBarHeightRef.current = h;
            }}
          >
            {/* Veg / Non-Veg Segmented Filter Row */}
            <View style={styles.dietFilterRow}>
              {(
                [
                  { key: 'ALL', label: `All (${restaurant.menuItems.length})`, dotColor: null },
                  { key: 'VEG', label: `Veg (${vegCount})`, dotColor: '#16A34A' },
                  { key: 'NON_VEG', label: `Non-Veg (${nonVegCount})`, dotColor: '#DC2626' },
                ] as const
              ).map((chip) => {
                const selected = dietFilter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    onPress={() => handleSelectDietFilter(chip.key)}
                    style={[
                      styles.dietChip,
                      selected &&
                        (chip.key === 'VEG'
                          ? styles.dietChipVegActive
                          : chip.key === 'NON_VEG'
                          ? styles.dietChipNonVegActive
                          : styles.dietChipAllActive),
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    {chip.dotColor && (
                      <View style={[styles.dietSquare, { borderColor: chip.dotColor }]}>
                        <View style={[styles.dietDot, { backgroundColor: chip.dotColor }]} />
                      </View>
                    )}
                    <Text
                      style={[
                        styles.dietChipText,
                        selected && styles.dietChipTextActive,
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Horizontal Scrolling Category Navigation */}
            {categoryNames.length > 0 && (
              <ScrollView
                ref={categoryScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled
                directionalLockEnabled
                contentContainerStyle={styles.categoryBarContent}
              >
                {categoryNames.map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onLayout={(e) => {
                        categoryPillLayoutsRef.current[cat] = {
                          x: e.nativeEvent.layout.x,
                          width: e.nativeEvent.layout.width,
                        };
                      }}
                      onPress={() => handlePressCategory(cat)}
                      activeOpacity={0.85}
                      style={[styles.categoryPill, isActive && styles.categoryPillActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Animated.Text
                        style={[
                          styles.categoryPillText,
                          isActive && styles.categoryPillTextActive,
                          isActive ? { transform: [{ scale: activeCatAnim }] } : null,
                        ]}
                      >
                        {cat}
                      </Animated.Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : (
          <View />
        )}

        {/* CHILD 2: Tab Body */}
        <View
          style={styles.bodyContainer}
          onLayout={(e) => {
            bodyOffsetYRef.current = e.nativeEvent.layout.y;
          }}
        >
          {activeTab === 'Menu' && (
            <Animated.View style={{ opacity: filterAnim.interpolate({ inputRange: [0.92, 1], outputRange: [0.7, 1], extrapolate: 'clamp' }) }}>
              {isMenuLoading ? (
                <>
                  <DishCardSkeleton />
                  <DishCardSkeleton />
                  <DishCardSkeleton />
                </>
              ) : menuSections.length === 0 ? (
                <View style={styles.emptyDishesCard}>
                  <Ionicons name="restaurant-outline" size={30} color={COLORS.textMuted} />
                  <Text style={styles.emptyDishesTitle}>No matching dishes</Text>
                  <Text style={styles.emptyDishesSub}>
                    {dietFilter === 'VEG'
                      ? `${restaurant.name} has no matching vegetarian dishes in this view.`
                      : dietFilter === 'NON_VEG'
                      ? `${restaurant.name} has no matching non-vegetarian dishes in this view.`
                      : 'No menu items are currently available for this restaurant.'}
                  </Text>
                  {dietFilter !== 'ALL' && (
                    <TouchableOpacity
                      style={styles.resetFilterBtn}
                      onPress={() => handleSelectDietFilter('ALL')}
                    >
                      <Text style={styles.resetFilterBtnText}>Show All Dishes</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                menuSections.map((section) => (
                  <View
                    key={section.category}
                    onLayout={(e) => {
                      sectionLocalYRef.current[section.category] = e.nativeEvent.layout.y;
                    }}
                    style={styles.menuSection}
                  >
                    <View style={styles.sectionTitleRow}>
                      <Text style={styles.sectionTitle}>{section.category}</Text>
                      <View style={styles.itemCountPill}>
                        <Text style={styles.itemCountText}>
                          {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                        </Text>
                      </View>
                    </View>

                    {section.items.map((item) => (
                      <DishCard
                        key={item.id}
                        item={item}
                        quantity={getItemQuantity(item.id)}
                        onPress={() => router.push(`/dish/${restaurant.id}/${item.id}`)}
                        onAdd={() => addItem(item, restaurant)}
                        onRemove={() => removeItem(item.id)}
                      />
                    ))}
                  </View>
                ))
              )}
            </Animated.View>
          )}

          {activeTab === 'Reviews' && (
            <View style={styles.infoCard}>
              {getCustomerApiUrl() ? (
                <>
                  <View style={styles.reviewSummaryRow}>
                    <View style={styles.bigRatingPill}>
                      <Ionicons name="star" size={18} color="#FFFFFF" />
                      <Text style={styles.bigRatingValue}>{restaurant.rating.toFixed(1)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoHeading}>Customer Ratings</Text>
                      <Text style={styles.infoSub}>
                        {reviews.length > 0
                          ? `${reviews.length} verified customer ${reviews.length === 1 ? 'review' : 'reviews'}`
                          : `Rated ${restaurant.rating.toFixed(1)} out of 5`}
                      </Text>
                    </View>
                  </View>

                  {isReviewsLoading ? (
                    <Text style={styles.infoMutedNote}>Loading customer reviews...</Text>
                  ) : reviewsError ? (
                    <View style={{ marginTop: 10 }}>
                      <Text style={styles.infoMutedNote}>{reviewsError}</Text>
                      <TouchableOpacity
                        onPress={() => setReviewsReloadNonce((n) => n + 1)}
                        style={{ marginTop: 8, alignSelf: 'flex-start' }}
                      >
                        <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 13 }}>
                          Retry
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : reviews.length === 0 ? (
                    <Text style={[styles.infoMutedNote, { marginTop: 10 }]}>
                      No written reviews yet for this restaurant.
                    </Text>
                  ) : (
                    <View style={{ marginTop: 14, gap: 12 }}>
                      {reviews.map((rev) => (
                        <View
                          key={rev.id}
                          style={{
                            borderTopWidth: 1,
                            borderTopColor: '#F3F4F6',
                            paddingTop: 12,
                          }}
                        >
                          <View
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary }}>
                              {rev.customerName}
                            </Text>
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                backgroundColor: '#15803D',
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 6,
                                gap: 3,
                              }}
                            >
                              <Ionicons name="star" size={11} color="#FFFFFF" />
                              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>
                                {rev.rating.toFixed(1)}
                              </Text>
                            </View>
                          </View>
                          {rev.createdAtLabel ? (
                            <Text style={{ fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 }}>
                              {rev.createdAtLabel}
                            </Text>
                          ) : null}
                          {rev.comment ? (
                            <Text style={{ fontSize: 13, color: COLORS.textSecondary, marginTop: 6, lineHeight: 19 }}>
                              {rev.comment}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  )}
                </>
              ) : (restaurant as Restaurant & { hasVerifiedReviews?: boolean }).hasVerifiedReviews ? (
                <View style={styles.reviewSummaryRow}>
                  <View style={styles.bigRatingPill}>
                    <Ionicons name="star" size={18} color="#FFFFFF" />
                    <Text style={styles.bigRatingValue}>{restaurant.rating.toFixed(1)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoHeading}>Customer Ratings</Text>
                    <Text style={styles.infoSub}>
                      Rated {restaurant.rating.toFixed(1)} out of 5 across {restaurant.ratingCount} ratings
                    </Text>
                  </View>
                </View>
              ) : __DEV__ ? (
                <>
                  <View style={styles.reviewSummaryRow}>
                    <View style={styles.bigRatingPill}>
                      <Ionicons name="star" size={18} color="#FFFFFF" />
                      <Text style={styles.bigRatingValue}>{restaurant.rating.toFixed(1)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoHeading}>Sample Rating Preview (Dev Only)</Text>
                      <Text style={styles.infoSub}>
                        Development placeholder: {restaurant.rating.toFixed(1)} / 5 ({restaurant.ratingCount})
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.infoMutedNote}>
                    Sample rating data is shown in development only. Live customer reviews are not yet connected.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.infoHeading}>Customer Reviews Unavailable</Text>
                  <Text style={styles.infoMutedNote}>
                    Customer ratings and written reviews will appear here once connected to the live review service.
                  </Text>
                </>
              )}
            </View>
          )}

          {activeTab === 'Info' && (
            <View style={styles.infoCard}>
              <Text style={styles.infoHeading}>About {restaurant.name}</Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Menu Availability: </Text>
                {availability.availableCount} of {availability.totalCount} dishes currently available
              </Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Tagline: </Text>
                {restaurant.tagline}
              </Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Address: </Text>
                {restaurant.address.fullAddress}
              </Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Cuisines: </Text>
                {restaurant.cuisines.join(', ')}
              </Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Delivery Estimate: </Text>
                {restaurant.deliveryTimeMins}
              </Text>
              <Text style={styles.infoLine}>
                <Text style={styles.infoLabel}>Cost for Two: </Text>
                {formatINR(restaurant.priceForTwo)}
              </Text>
            </View>
          )}

          <View style={{ height: 110 + insets.bottom }} />
        </View>
      </ScrollView>

      <FloatingCartBar respectBottomInset />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topHeaderBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  topIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginHorizontal: 8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
  },
  stateScroll: {
    padding: 16,
  },
  headerBlock: {
    backgroundColor: '#FFFFFF',
  },
  heroContainer: {
    position: 'relative',
    width: '100%',
    height: 184,
    backgroundColor: '#1E293B',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroGradient: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroStatusRow: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pureVegChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pureVegChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  openStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  openPillBg: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  closedPillBg: {
    backgroundColor: 'rgba(127, 29, 29, 0.9)',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  openStatusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  summaryCard: {
    marginHorizontal: 14,
    marginTop: -26,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  restaurantName: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  cuisinesText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 3,
  },
  ratingBox: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    minWidth: 56,
  },
  ratingTopHalf: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 3,
  },
  ratingNum: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  ratingCountLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metricDot: {
    marginHorizontal: 6,
    color: COLORS.textMuted,
  },
  metricMuted: {
    fontSize: 12,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  offersStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  offerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  offerPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  freeDelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  freeDelPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },
  tabBar: {
    flexDirection: 'row',
    marginTop: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
    marginRight: 26,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: COLORS.primary,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  stickyMenuNav: {
    backgroundColor: '#FFFFFF',
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    zIndex: 5,
  },
  dietFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 10,
  },
  dietChip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  dietChipAllActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  dietChipVegActive: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  dietChipNonVegActive: {
    backgroundColor: '#B91C1C',
    borderColor: '#B91C1C',
  },
  dietSquare: {
    width: 13,
    height: 13,
    borderRadius: 3,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dietChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  dietChipTextActive: {
    color: '#FFFFFF',
  },
  categoryBarContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryPill: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: '#FEF2F2',
    borderColor: COLORS.primary,
  },
  categoryPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  categoryPillTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  menuSection: {
    paddingTop: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  itemCountPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  itemCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  emptyDishesCard: {
    marginTop: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
  },
  emptyDishesTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  emptyDishesSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  resetFilterBtn: {
    marginTop: 14,
    minHeight: 44,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
  },
  resetFilterBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  infoCard: {
    marginTop: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  reviewSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  bigRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.success,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  bigRatingValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  infoHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  infoSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  infoMutedNote: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    lineHeight: 18,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  infoLine: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: 8,
  },
  infoLabel: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  centerStateBox: {
    flex: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  stateTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  stateMessage: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    marginBottom: 18,
  },
  stateBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  retryPrimaryBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  retrySecondaryBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retrySecondaryText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
