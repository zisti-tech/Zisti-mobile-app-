import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  COLORS,
  MenuCustomisationGroup,
  MenuItem,
  Restaurant,
  formatINR,
} from '@zisti/shared';
import { useCatalogueStore } from '../../../store/catalogueStore';
import { VegBadge } from '../../../components/VegBadge';
import { useCartStore } from '../../../store/cartStore';
import { isDishAvailable } from '../../../utils/restaurantMenu';
import { resolveDishImageSource } from '../../../utils/dishImages';
import {
  SelectionsByGroup,
  calculateCustomizedLineTotal,
  calculateCustomizedUnitPrice,
  flattenSelectedCustomisations,
  getEffectiveMaxSelections,
  getEffectiveMinSelections,
  initializeSelections,
  isOptionAvailable,
  toggleOptionSelection,
  validateCustomisationSelections,
} from '../../../utils/foodCustomisation';

export default function FoodDetailsScreen() {
  const { restaurantId, itemId } = useLocalSearchParams<{
    restaurantId?: string;
    itemId?: string;
  }>();
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const addItem = useCartStore((s) => s.addItem);

  const heroImageHeight = Math.round(Math.min(296, Math.max(220, windowHeight * 0.31)));

  const [quantity, setQuantity] = useState(1);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const buttonScale = useRef(new Animated.Value(1)).current;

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

  const { restaurants, restaurantsById, loadRestaurantById } = useCatalogueStore();

  useEffect(() => {
    if (restaurantId && !restaurantsById[restaurantId]) {
      void loadRestaurantById(restaurantId);
    }
  }, [restaurantId, restaurantsById, loadRestaurantById]);

  const restaurant: Restaurant | null = useMemo(() => {
    if (!restaurantId) return null;
    return (
      restaurantsById[restaurantId] ??
      restaurants.find((r) => r.id === restaurantId) ??
      null
    );
  }, [restaurantId, restaurants, restaurantsById]);

  const dish: MenuItem | null = useMemo(() => {
    if (!restaurant || !itemId) return null;
    return restaurant.menuItems.find((m) => m.id === itemId) ?? null;
  }, [restaurant, itemId]);

  const groups: MenuCustomisationGroup[] = useMemo(
    () => dish?.customisationGroups ?? [],
    [dish]
  );

  const [selections, setSelections] = useState<SelectionsByGroup>(() =>
    initializeSelections(groups)
  );

  useEffect(() => {
    setSelections(initializeSelections(groups));
    setValidationErrors({});
    setLimitNotice(null);
    setQuantity(1);
  }, [dish?.id, groups]);

  const pulseFeedback = () => {
    if (reduceMotion) return;
    buttonScale.setValue(0.96);
    Animated.timing(buttonScale, {
      toValue: 1,
      duration: 170,
      useNativeDriver: true,
    }).start();
  };

  if (!restaurant || !dish) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close food details"
          >
            <Ionicons name="close" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Dish Details</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="fast-food-outline" size={34} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>Dish Unavailable</Text>
          <Text style={styles.emptySub}>
            This menu item could not be found or is no longer available from the restaurant.
          </Text>
          <TouchableOpacity style={styles.emptyActionBtn} onPress={() => router.back()}>
            <Text style={styles.emptyActionText}>Return to Menu</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const available = isDishAvailable(dish);
  const { source: imageSource, isLocalAsset } = resolveDishImageSource(dish);

  const selectedCustomisations = flattenSelectedCustomisations(groups, selections);
  const unitPrice = calculateCustomizedUnitPrice(dish.price, selectedCustomisations);
  const totalPrice = calculateCustomizedLineTotal(dish.price, selectedCustomisations, quantity);

  const handleToggleOption = (group: MenuCustomisationGroup, optionId: string) => {
    const current = selections[group.id] || [];
    const { nextIds, limitWarning } = toggleOptionSelection(group, current, optionId);
    setSelections((prev) => ({ ...prev, [group.id]: nextIds }));
    setLimitNotice(limitWarning);
    if (validationErrors[group.id]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[group.id];
        return next;
      });
    }
    pulseFeedback();
  };

  const handleDecrementQty = () => {
    setQuantity((q) => Math.max(1, q - 1));
    pulseFeedback();
  };

  const handleIncrementQty = () => {
    setQuantity((q) => Math.min(20, q + 1));
    pulseFeedback();
  };

  const handleAddToCart = () => {
    if (!available) return;

    const errors = validateCustomisationSelections(groups, selections);
    if (errors.length > 0) {
      const nextMap: Record<string, string> = {};
      for (const err of errors) {
        nextMap[err.groupId] = err.message;
      }
      setValidationErrors(nextMap);
      setLimitNotice(errors[0].message);
      return;
    }

    addItem(dish, restaurant, {
      quantity,
      selectedCustomisations,
    });
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      {/* Top Navigation Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close food details"
        >
          <Ionicons name="close" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {restaurant.name}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          groups.length === 0 ? styles.scrollContentFill : null,
        ]}
      >
        <View>
          {/* Large Food Image */}
          <View
            style={[
              styles.heroImageWrap,
              { height: heroImageHeight },
              isLocalAsset ? { backgroundColor: '#FFFFFF' } : null,
            ]}
          >
          <Image
            source={imageSource}
            style={[styles.heroImage, !available && { opacity: 0.6 }]}
            resizeMode={isLocalAsset ? 'contain' : 'cover'}
          />
          {!isLocalAsset && (
            <LinearGradient
              colors={['rgba(15,23,42,0)', 'rgba(15,23,42,0.45)']}
              style={styles.heroScrim}
              pointerEvents="none"
            />
          )}
          <View style={styles.heroBadgesRow}>
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{dish.category}</Text>
            </View>
            {!available && (
              <View style={styles.soldOutChip}>
                <Text style={styles.soldOutChipText}>SOLD OUT</Text>
              </View>
            )}
          </View>
        </View>

        {/* Dish Summary Card */}
        <View style={styles.summarySection}>
          <View style={styles.metaTopRow}>
            <VegBadge isVeg={dish.isVeg} size={16} />
            <Text style={styles.dietText}>{dish.isVeg ? 'Veg' : 'Non-Veg'}</Text>
            {typeof dish.rating === 'number' && (
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={12} color="#D97706" />
                <Text style={styles.ratingText}>{dish.rating.toFixed(1)}</Text>
              </View>
            )}
          </View>

          <Text style={styles.dishTitle}>{dish.name}</Text>

          <View style={styles.priceRow}>
            <Text style={styles.basePrice}>{formatINR(dish.price)}</Text>
            {unitPrice > dish.price && (
              <Text style={styles.addonsPriceNote}>
                + {formatINR(unitPrice - dish.price)} add-ons ({formatINR(unitPrice)} each)
              </Text>
            )}
          </View>

          {dish.description ? (
            <Text style={styles.dishDescription}>{dish.description}</Text>
          ) : null}
        </View>

        {/* Validation / Selection Limit Banner */}
        {limitNotice && (
          <View style={styles.noticeBanner}>
            <Ionicons name="alert-circle" size={16} color="#B91C1C" />
            <Text style={styles.noticeBannerText}>{limitNotice}</Text>
          </View>
        )}

        {/* Customisation Groups (rendered only when menu data provides real groups) */}
        {groups.length > 0 ? (
          <View style={styles.groupsContainer}>
            {groups.map((group) => {
              const selectedIds = selections[group.id] || [];
              const min = getEffectiveMinSelections(group);
              const max = getEffectiveMaxSelections(group);
              const errMsg = validationErrors[group.id];

              const ruleHint =
                group.selectionType === 'SINGLE'
                  ? min > 0
                    ? 'Required • Choose 1'
                    : 'Optional • Choose up to 1'
                  : max !== null
                    ? `${min > 0 ? `Required (min ${min}) • ` : ''}Select up to ${max}`
                    : min > 0
                      ? `Required (min ${min})`
                      : 'Optional • Multi-select';

              return (
                <View
                  key={group.id}
                  style={[styles.groupCard, errMsg ? styles.groupCardError : null]}
                >
                  <View style={styles.groupHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.groupTitle}>{group.title}</Text>
                      <Text style={styles.groupSubtitle}>{ruleHint}</Text>
                    </View>
                    <View
                      style={[
                        styles.reqBadge,
                        min > 0 ? styles.reqBadgeRequired : styles.reqBadgeOptional,
                      ]}
                    >
                      <Text
                        style={[
                          styles.reqBadgeText,
                          min > 0 ? styles.reqTextRequired : styles.reqTextOptional,
                        ]}
                      >
                        {min > 0 ? 'REQUIRED' : 'OPTIONAL'}
                      </Text>
                    </View>
                  </View>

                  {errMsg && <Text style={styles.groupErrorText}>{errMsg}</Text>}

                  {group.options.map((opt) => {
                    const checked = selectedIds.includes(opt.id);
                    const optAvailable = isOptionAvailable(opt);
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => handleToggleOption(group, opt.id)}
                        disabled={!optAvailable}
                        style={[
                          styles.optionRow,
                          checked && styles.optionRowSelected,
                          !optAvailable && styles.optionRowDisabled,
                        ]}
                        accessibilityRole={group.selectionType === 'SINGLE' ? 'radio' : 'checkbox'}
                        accessibilityState={{ checked, disabled: !optAvailable }}
                      >
                        <View style={styles.optionLeft}>
                          {typeof opt.isVeg === 'boolean' && (
                            <VegBadge isVeg={opt.isVeg} size={13} />
                          )}
                          <Text
                            style={[
                              styles.optionName,
                              !optAvailable && styles.optionNameDisabled,
                            ]}
                          >
                            {opt.name}
                          </Text>
                          {!optAvailable && (
                            <Text style={styles.optUnavailableTag}>Unavailable</Text>
                          )}
                        </View>

                        <View style={styles.optionRight}>
                          <Text style={styles.optionPrice}>
                            {opt.additionalPrice > 0
                              ? `+${formatINR(opt.additionalPrice)}`
                              : 'Included'}
                          </Text>
                          <View
                            style={[
                              group.selectionType === 'SINGLE'
                                ? styles.radioOuter
                                : styles.checkboxOuter,
                              checked && styles.selectorCheckedBorder,
                              checked &&
                                group.selectionType === 'MULTIPLE' &&
                                styles.checkboxCheckedBg,
                            ]}
                          >
                            {checked &&
                              (group.selectionType === 'SINGLE' ? (
                                <View style={styles.radioInner} />
                              ) : (
                                <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                              ))}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.noCustomisationWrap}>
            <View style={styles.noCustomisationRow}>
              <View style={styles.noCustomisationIcon}>
                <Ionicons name="information-circle-outline" size={18} color="#64748B" />
              </View>
              <Text style={styles.noCustomisationText}>
                Standard preparation • No customisation options available for this dish.
              </Text>
            </View>
          </View>
        )}
        </View>

        {groups.length === 0 && (
          <View style={styles.kitchenMetaFooter}>
            <Ionicons name="storefront-outline" size={15} color="#64748B" />
            <Text style={styles.kitchenMetaText} numberOfLines={1}>
              Prepared fresh by {restaurant.name} • {restaurant.deliveryTimeMins}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Bar: Quantity Stepper + Dynamic Add to Cart CTA */}
      <View style={styles.bottomBar}>
        <View style={styles.qtyControl}>
          <TouchableOpacity
            onPress={handleDecrementQty}
            disabled={!available || quantity <= 1}
            style={[styles.qtyBtn, (!available || quantity <= 1) && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Decrease quantity"
          >
            <Text style={styles.qtyBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.qtyValue}>{quantity}</Text>
          <TouchableOpacity
            onPress={handleIncrementQty}
            disabled={!available || quantity >= 20}
            style={[styles.qtyBtn, (!available || quantity >= 20) && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Increase quantity"
          >
            <Text style={styles.qtyBtnText}>+</Text>
          </TouchableOpacity>
        </View>

        <Animated.View style={[styles.addBtnWrap, { transform: [{ scale: buttonScale }] }]}>
          <TouchableOpacity
            onPress={handleAddToCart}
            disabled={!available}
            activeOpacity={0.9}
            style={[styles.addToCartBtn, !available && styles.addToCartBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel={
              available ? `Add item for ${formatINR(totalPrice)}` : 'Item currently unavailable'
            }
          >
            <Text style={styles.addToCartText}>
              {available
                ? `Add to Cart • ${formatINR(totalPrice)}`
                : 'Currently Unavailable'}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginHorizontal: 8,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  scrollContentFill: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  heroImageWrap: {
    width: '100%',
    height: 248,
    backgroundColor: '#E2E8F0',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroBadgesRow: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryChip: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  categoryChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  soldOutChip: {
    backgroundColor: '#B91C1C',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  soldOutChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  summarySection: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dietText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#B45309',
  },
  dishTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 8,
    lineHeight: 28,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  basePrice: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  addonsPriceNote: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  dishDescription: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: 10,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  noticeBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B91C1C',
  },
  groupsContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  groupCardError: {
    borderColor: '#EF4444',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  groupTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  groupSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  reqBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  reqBadgeRequired: {
    backgroundColor: '#FEF2F2',
  },
  reqBadgeOptional: {
    backgroundColor: '#F1F5F9',
  },
  reqBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  reqTextRequired: {
    color: COLORS.primary,
  },
  reqTextOptional: {
    color: '#64748B',
  },
  groupErrorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 8,
  },
  optionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  optionRowSelected: {
    backgroundColor: '#FFF1F2',
  },
  optionRowDisabled: {
    opacity: 0.5,
  },
  optionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 10,
  },
  optionName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  optionNameDisabled: {
    color: COLORS.textMuted,
  },
  optUnavailableTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  optionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  checkboxOuter: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorCheckedBorder: {
    borderColor: COLORS.primary,
  },
  checkboxCheckedBg: {
    backgroundColor: COLORS.primary,
  },
  noCustomisationWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  noCustomisationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  noCustomisationIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noCustomisationText: {
    flex: 1,
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    lineHeight: 18,
  },
  kitchenMetaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 4,
  },
  kitchenMetaText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  qtyControl: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 4,
  },
  qtyBtn: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primary,
  },
  qtyValue: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  addBtnWrap: {
    flex: 1,
  },
  addToCartBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
    elevation: 3,
  },
  addToCartBtnDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  emptyActionBtn: {
    minHeight: 44,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    justifyContent: 'center',
  },
  emptyActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
