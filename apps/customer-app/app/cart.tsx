import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MOCK_COUPONS, formatINR } from '@zisti/shared';
import { useCartStore } from '../store/cartStore';

export default function CartScreen() {
  const router = useRouter();
  const {
    items,
    restaurant,
    appliedCoupon,
    addItem,
    removeItem,
    applyCoupon,
    removeCoupon,
    getBill,
  } = useCartStore();

  const [couponInput, setCouponInput] = useState('');

  const bill = getBill();

  const handleApplyInputCoupon = () => {
    const found = MOCK_COUPONS.find(
      (c) => c.code.toUpperCase() === couponInput.trim().toUpperCase()
    );
    if (found) {
      if (bill.itemTotal >= found.minOrderValue) {
        applyCoupon(found);
        setCouponInput('');
        Alert.alert('Coupon Applied', `Coupon ${found.code} applied successfully!`);
      } else {
        Alert.alert(
          'Minimum Order Not Met',
          `Add items worth ${formatINR(found.minOrderValue - bill.itemTotal)} more to apply this coupon.`
        );
      }
    } else {
      Alert.alert('Invalid Coupon', 'Please enter a valid coupon code like ZISTI50 or SAVE100.');
    }
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.emptyContainer}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Your Cart</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.emptyContent}>
          <Ionicons name="cart-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySubtitle}>
            Looks like you haven't added anything to your cart yet.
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
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Cart Items List */}
        <View style={styles.cardSection}>
          <Text style={styles.sectionHeader}>Items Added</Text>
          {items.map((cartItem) => (
            <View key={cartItem.menuItem.id} style={styles.itemRow}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{cartItem.menuItem.name}</Text>
                <Text style={styles.itemPrice}>
                  {formatINR(cartItem.menuItem.price * cartItem.quantity)}
                </Text>
              </View>

              <View style={styles.counterBox}>
                <TouchableOpacity
                  onPress={() => removeItem(cartItem.menuItem.id)}
                  style={styles.counterBtn}
                >
                  <Text style={styles.counterBtnText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.quantityNum}>{cartItem.quantity}</Text>
                <TouchableOpacity
                  onPress={() =>
                    addItem(cartItem.menuItem, restaurant || { id: cartItem.restaurantId } as any)
                  }
                  style={styles.counterBtn}
                >
                  <Text style={styles.counterBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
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
              onChangeText={setCouponInput}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.couponApplyBtn}
              onPress={handleApplyInputCoupon}
            >
              <Text style={styles.couponApplyBtnText}>Apply</Text>
            </TouchableOpacity>
          </View>

          {/* Suggested Coupons */}
          <View style={styles.suggestedCoupons}>
            {MOCK_COUPONS.map((coupon) => {
              const isApplied = appliedCoupon?.code === coupon.code;
              return (
                <View key={coupon.code} style={styles.couponCard}>
                  <View style={styles.couponCardLeft}>
                    <Text style={styles.couponBadge}>{coupon.code}</Text>
                    <Text style={styles.couponDesc}>{coupon.title}</Text>
                  </View>

                  {isApplied ? (
                    <TouchableOpacity
                      style={styles.appliedPill}
                      onPress={removeCoupon}
                    >
                      <Text style={styles.appliedText}>Applied ✓</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.applyPill}
                      onPress={() => applyCoupon(coupon)}
                    >
                      <Text style={styles.applyText}>Apply</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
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
          style={styles.proceedBtn}
          activeOpacity={0.9}
          onPress={() => router.push('/checkout')}
        >
          <Text style={styles.proceedBtnText}>
            Proceed to Checkout • {formatINR(bill.grandTotal)}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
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
    padding: 4,
  },
  headerCenter: {
    alignItems: 'center',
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  itemInfo: {
    flex: 1,
    paddingRight: 12,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  itemPrice: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
  couponInputRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  couponInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  couponApplyBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    marginLeft: 8,
  },
  couponApplyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  suggestedCoupons: {
    gap: 10,
  },
  couponCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#FDF2F3',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  couponCardLeft: {
    flex: 1,
    marginRight: 8,
  },
  couponBadge: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  couponDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  appliedPill: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  appliedText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  applyPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  applyText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  billLabel: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
  },
  billValue: {
    fontSize: 13.5,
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
    alignItems: 'center',
    paddingTop: 4,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primary,
  },
  bottomBar: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  proceedBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginRight: 6,
  },
  emptyContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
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
    marginTop: 6,
    marginBottom: 24,
  },
  browseBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
