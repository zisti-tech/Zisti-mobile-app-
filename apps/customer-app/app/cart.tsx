import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  Coupon,
  MOCK_COUPONS,
  buildCartItemKey,
  formatINR,
  getCartItemUnitPrice,
} from '@zisti/shared';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { useRewardsStore } from '../store/rewardsStore';
import { couponService } from '../services/couponService';
import { getCustomerApiUrl } from '../utils/apiConfig';
import { resolveDishImageSource } from '../utils/dishImages';
import { isDishAvailable } from '../utils/restaurantMenu';
import {
  getUnavailableCartItems,
  validateCouponForSubtotal,
} from '../utils/cartCheckoutValidation';
import { VegBadge } from '../components/VegBadge';

export default function CartScreen() {
  const router = useRouter();
  const {
    items,
    restaurant,
    appliedCoupon,
    addItem,
    removeItem,
    removeCartItem,
    applyCoupon,
    removeCoupon,
    getBill,
  } = useCartStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [remoteCoupons, setRemoteCoupons] = useState<Coupon[]>([]);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';
  const rewardCodesMap = useRewardsStore((s) => s.rewardCodes);
  const rewardCodes = Object.values(rewardCodesMap).filter((rc) => rc.customerId === customerId);

  useEffect(() => {
    if (!getCustomerApiUrl()) return;
    void couponService.fetchActiveCoupons().then((res) => {
      if (res.ok) setRemoteCoupons(res.coupons);
    });
  }, []);

  const activeRewardCoupons: Coupon[] = rewardCodes
    .filter((r) => r.status === 'ACTIVE')
    .map((r) => ({
      code: r.code,
      title: `${r.title} (Scratch & Win)`,
      description: 'Single-use Scratch & Win reward code',
      flatDiscount: r.discountAmount,
      minOrderValue: r.minOrderValue,
    }));

  const allAvailableCoupons: Coupon[] = useMemo(
    () =>
      remoteCoupons.length > 0
        ? [...activeRewardCoupons, ...remoteCoupons]
        : __DEV__ && !getCustomerApiUrl()
        ? [...activeRewardCoupons, ...MOCK_COUPONS]
        : activeRewardCoupons,
    [activeRewardCoupons, remoteCoupons]
  );

  const bill = getBill();
  const unavailableItems = useMemo(() => getUnavailableCartItems(items), [items]);
  const hasUnavailable = unavailableItems.length > 0;

  const appliedCouponStatus = useMemo(() => {
    if (!appliedCoupon) return null;
    return validateCouponForSubtotal(appliedCoupon, bill.itemTotal);
  }, [appliedCoupon, bill.itemTotal]);

  const tryApplyCoupon = async (coupon: Coupon) => {
    if (isValidatingCoupon) return;
    setCouponError(null);
    if (getCustomerApiUrl()) {
      setIsValidatingCoupon(true);
      try {
        const remote = await couponService.validateCoupon({
          code: coupon.code,
          cartSubtotal: bill.itemTotal,
        });
        if (!remote.ok) {
          setCouponError(remote.message);
          Alert.alert('Coupon Not Eligible', remote.message);
          return;
        }
        applyCoupon({
          ...coupon,
          flatDiscount: remote.discountAmount,
          discountPercentage: undefined,
        });
        setCouponInput('');
        Alert.alert('Coupon Applied', `Coupon ${remote.code} applied (₹${remote.discountAmount} off)!`);
        return;
      } finally {
        setIsValidatingCoupon(false);
      }
    }

    const check = validateCouponForSubtotal(coupon, bill.itemTotal);
    if (!check.valid) {
      setCouponError(check.reason || 'Coupon cannot be applied.');
      Alert.alert('Coupon Not Eligible', check.reason || 'Coupon cannot be applied.');
      return;
    }
    applyCoupon(coupon);
    setCouponInput('');
    Alert.alert('Coupon Applied', `Coupon ${coupon.code} applied successfully!`);
  };

  const handleApplyInputCoupon = async () => {
    setCouponError(null);
    const normalized = couponInput.trim().toUpperCase();
    if (!normalized) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    const usedReward = rewardCodes.find((r) => r.code === normalized && r.status === 'USED');
    if (usedReward) {
      const msg = `Reward code ${normalized} has already been redeemed.`;
      setCouponError(msg);
      Alert.alert('Code Already Used', msg);
      return;
    }

    const found = allAvailableCoupons.find((c) => c.code.toUpperCase() === normalized);
    if (!found && !getCustomerApiUrl()) {
      const msg = 'Please enter a valid active coupon or Scratch & Win reward code.';
      setCouponError(msg);
      Alert.alert('Invalid Coupon', msg);
      return;
    }

    await tryApplyCoupon(
      found ?? {
        code: normalized,
        title: normalized,
        description: 'Promo code',
        minOrderValue: 0,
      },
    );
  };

  const handleRemoveUnavailable = () => {
    for (const item of unavailableItems) {
      const key =
        item.cartItemKey || buildCartItemKey(item.menuItem.id, item.selectedCustomisations);
      removeCartItem(key);
    }
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.emptyContainer} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Your Cart</Text>
          <View style={{ width: 32 }} />
        </View>

        <View style={styles.emptyContent}>
          <Ionicons name="cart-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySubtitle}>
            Looks like you haven&apos;t added anything to your cart yet.
          </Text>
          <TouchableOpacity
            style={styles.browseBtn}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.browseBtnText}>Explore Restaurants</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Your Cart</Text>
          {restaurant && (
            <Text style={styles.restaurantSub} numberOfLines={1}>
              {restaurant.name}
            </Text>
          )}
        </View>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {hasUnavailable && (
          <View style={styles.warningCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.warningTitle}>Unavailable Item in Cart</Text>
              <Text style={styles.warningText}>
                Remove unavailable items before proceeding to checkout.
              </Text>
            </View>
            <TouchableOpacity style={styles.warningBtn} onPress={handleRemoveUnavailable}>
              <Text style={styles.warningBtnText}>Remove</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Cart Items List */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionHeader}>Items Added ({items.length})</Text>
          {items.map((cartItem) => {
            const itemKey =
              cartItem.cartItemKey ||
              buildCartItemKey(cartItem.menuItem.id, cartItem.selectedCustomisations);
            const unitPrice = getCartItemUnitPrice(cartItem);
            const lineTotal = unitPrice * cartItem.quantity;
            const addonsLabel = (cartItem.selectedCustomisations ?? [])
              .map((c) => c.optionName)
              .join(' • ');
            const available = isDishAvailable(cartItem.menuItem);
            const { source: imageSource, isLocalAsset } = resolveDishImageSource(
              cartItem.menuItem
            );

            return (
              <View
                key={itemKey}
                style={[styles.itemRow, !available && styles.itemRowUnavailable]}
              >
                <Image
                  source={imageSource}
                  style={[styles.itemThumb, isLocalAsset && { backgroundColor: '#FFFFFF' }]}
                  resizeMode={isLocalAsset ? 'contain' : 'cover'}
                />

                <View style={styles.itemInfo}>
                  <View style={styles.itemNameRow}>
                    <VegBadge isVeg={cartItem.menuItem.isVeg} size={13} />
                    <Text style={styles.itemName} numberOfLines={2}>
                      {cartItem.menuItem.name}
                    </Text>
                  </View>

                  {addonsLabel ? (
                    <Text style={styles.addonsText} numberOfLines={2}>
                      {addonsLabel}
                    </Text>
                  ) : null}

                  <Text style={styles.itemPrice}>
                    {formatINR(lineTotal)}
                    {cartItem.quantity > 1 ? ` (${formatINR(unitPrice)} each)` : ''}
                  </Text>

                  {!available && (
                    <Text style={styles.unavailItemLabel}>Currently Unavailable</Text>
                  )}
                </View>

                <View style={styles.itemRightCol}>
                  <View style={styles.counterBox}>
                    <TouchableOpacity
                      onPress={() => removeItem(itemKey)}
                      style={styles.counterBtn}
                      accessibilityLabel={`Decrease ${cartItem.menuItem.name}`}
                    >
                      <Text style={styles.counterBtnText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.quantityNum}>{cartItem.quantity}</Text>
                    <TouchableOpacity
                      onPress={() =>
                        addItem(
                          cartItem.menuItem,
                          restaurant || ({ id: cartItem.restaurantId, name: cartItem.restaurantName } as any),
                          { selectedCustomisations: cartItem.selectedCustomisations }
                        )
                      }
                      disabled={!available}
                      style={[styles.counterBtn, !available && { opacity: 0.4 }]}
                      accessibilityLabel={`Increase ${cartItem.menuItem.name}`}
                    >
                      <Text style={styles.counterBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => removeCartItem(itemKey)}
                    style={styles.removeItemBtn}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`Remove ${cartItem.menuItem.name}`}
                  >
                    <Ionicons name="trash-outline" size={14} color="#DC2626" />
                    <Text style={styles.removeItemText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>

        {/* Apply Coupon Section */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionHeader}>Apply Coupon</Text>

          <View style={styles.couponInputRow}>
            <TextInput
              style={styles.couponInput}
              placeholder="Enter coupon code"
              placeholderTextColor={COLORS.textMuted}
              value={couponInput}
              onChangeText={(t) => {
                setCouponInput(t);
                setCouponError(null);
              }}
              autoCapitalize="characters"
            />
            <TouchableOpacity style={styles.couponApplyBtn} onPress={handleApplyInputCoupon}>
              <Text style={styles.couponApplyBtnText}>Apply</Text>
            </TouchableOpacity>
          </View>

          {couponError && <Text style={styles.couponErrorText}>{couponError}</Text>}

          {appliedCoupon && appliedCouponStatus && !appliedCouponStatus.valid && (
            <View style={styles.couponWarnBox}>
              <Text style={styles.couponWarnText}>{appliedCouponStatus.reason}</Text>
              <TouchableOpacity onPress={removeCoupon}>
                <Text style={styles.couponWarnRemove}>Remove</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Available Coupons & Scratch Rewards */}
          {allAvailableCoupons.length > 0 ? (
            <View style={styles.suggestedCoupons}>
              {allAvailableCoupons.map((coupon) => {
                const isApplied = appliedCoupon?.code === coupon.code;
                const eligible = validateCouponForSubtotal(coupon, bill.itemTotal);
                return (
                  <View key={coupon.code} style={styles.couponCard}>
                    <View style={styles.couponCardLeft}>
                      <Text style={styles.couponBadge}>{coupon.code}</Text>
                      <Text style={styles.couponDesc}>{coupon.title}</Text>
                      {!eligible.valid && !isApplied && (
                        <Text style={styles.couponMinHint}>{eligible.reason}</Text>
                      )}
                    </View>

                    {isApplied ? (
                      <TouchableOpacity style={styles.appliedPill} onPress={removeCoupon}>
                        <Text style={styles.appliedText}>Applied ✓</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.applyPill,
                          !eligible.valid && styles.applyPillDisabled,
                        ]}
                        onPress={() => tryApplyCoupon(coupon)}
                      >
                        <Text
                          style={[
                            styles.applyText,
                            !eligible.valid && { color: COLORS.textMuted },
                          ]}
                        >
                          Apply
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={styles.noCouponsNote}>
              No promotional coupons are currently available. Enter a valid Scratch & Win reward code above if you have one.
            </Text>
          )}
        </View>

        {/* Bill Details */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionHeader}>Bill Details</Text>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item total</Text>
            <Text style={styles.billValue}>{formatINR(bill.itemTotal)}</Text>
          </View>

          {bill.discount > 0 && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: COLORS.success }]}>
                Discount ({appliedCoupon?.code})
              </Text>
              <Text style={[styles.billValue, { color: COLORS.success }]}>
                -{formatINR(bill.discount)}
              </Text>
            </View>
          )}

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery fee</Text>
            <Text style={styles.billValue}>
              {bill.deliveryFee === 0 ? 'FREE' : formatINR(bill.deliveryFee)}
            </Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Platform fee</Text>
            <Text style={styles.billValue}>{formatINR(bill.platformFee)}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Taxes (5% GST)</Text>
            <Text style={styles.billValue}>{formatINR(bill.taxes)}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatINR(bill.grandTotal)}</Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Bottom Fixed Checkout Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.proceedBtn, hasUnavailable && styles.proceedBtnDisabled]}
          disabled={hasUnavailable}
          activeOpacity={0.9}
          onPress={() => router.push('/checkout')}
        >
          <Text style={styles.proceedBtnText}>
            {hasUnavailable
              ? 'Remove Unavailable Items'
              : `Proceed to Checkout • ${formatINR(bill.grandTotal)}`}
          </Text>
          {!hasUnavailable && <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backBtn: {
    minWidth: 40,
    minHeight: 40,
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  restaurantSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  warningTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#B91C1C',
  },
  warningText: {
    fontSize: 12,
    color: '#991B1B',
    marginTop: 2,
  },
  warningBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  warningBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 10,
  },
  itemRowUnavailable: {
    opacity: 0.72,
  },
  itemThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  itemInfo: {
    flex: 1,
    paddingRight: 4,
  },
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addonsText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
    lineHeight: 16,
  },
  itemPrice: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  unavailItemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
    marginTop: 3,
  },
  itemRightCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 34,
  },
  counterBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
  },
  quantityNum: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    paddingHorizontal: 6,
  },
  removeItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  removeItemText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#DC2626',
  },
  couponInputRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  couponInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  couponApplyBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
    marginLeft: 8,
  },
  couponApplyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  couponErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 8,
  },
  couponWarnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    gap: 8,
  },
  couponWarnText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  couponWarnRemove: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  suggestedCoupons: {
    gap: 10,
    marginTop: 4,
  },
  couponCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  couponCardLeft: {
    flex: 1,
    paddingRight: 10,
  },
  couponBadge: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  couponDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  couponMinHint: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 3,
    fontWeight: '600',
  },
  applyPill: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  applyPillDisabled: {
    borderColor: '#D1D5DB',
  },
  applyText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  appliedPill: {
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  appliedText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '700',
  },
  noCouponsNote: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  billLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  billValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: 10,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  bottomBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  proceedBtn: {
    minHeight: 50,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  proceedBtnDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  emptyContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  browseBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 24,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
