import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  buildCartItemKey,
  formatINR,
  getCartItemUnitPrice,
} from '@zisti/shared';
import { useCartStore } from '../store/cartStore';
import { useOrderStore } from '../store/orderStore';
import { useAuthStore } from '../store/authStore';
import { useWalletStore } from '../store/walletStore';
import { useRewardsStore } from '../store/rewardsStore';
import { useAddressStore } from '../store/addressStore';
import { sanitizePhoneDigits } from '../utils/authValidation';
import {
  ServerOrderQuote,
  createCloudOrder,
  getOrdersApiBaseUrl,
  requestOrderQuote,
} from '../services/orderService';
import {
  PaymentMethodType,
  getUnavailableCartItems,
  validateCouponForSubtotal,
  validateDeliveryAddress,
  validatePaymentMethodSelection,
} from '../utils/cartCheckoutValidation';

const IS_PAYMENT_GATEWAY_CONFIGURED = Boolean(
  process.env.EXPO_PUBLIC_PAYMENTS_API_URL?.trim()
);

export default function CheckoutScreen() {
  const router = useRouter();
  const { getBill, clearCart, items, restaurant, appliedCoupon } = useCartStore();
  const { setActiveOrder } = useOrderStore();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const wallet = useWalletStore(
    (s) => s.walletsByCustomer[customerId] ?? s.walletsByCustomer['cust-101']
  );
  const debitWallet = useWalletStore((s) => s.debitWallet);
  const redeemCode = useRewardsStore((s) => s.redeemCode);
  const rewardCodesMap = useRewardsStore((s) => s.rewardCodes);
  const rewardCodes = Object.values(rewardCodesMap).filter((rc) => rc.customerId === customerId);

  const {
    addresses,
    selectedAddressId,
    selectAddress,
    fetchAddressesRemote,
    saveAddressRemote,
  } = useAddressStore();
  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) ?? null,
    [addresses, selectedAddressId]
  );

  const [selectedPayment, setSelectedPayment] = useState<PaymentMethodType>(
    IS_PAYMENT_GATEWAY_CONFIGURED ? 'UPI' : 'COD'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [serverQuote, setServerQuote] = useState<ServerOrderQuote | null>(null);
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const submittingRef = useRef(false);

  // Address Modal state
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPincode, setAddrPincode] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrFormError, setAddrFormError] = useState<string | null>(null);

  const bill = getBill();
  const effectivePricing = useMemo(
    () =>
      serverQuote
        ? {
            itemTotal: serverQuote.subtotal,
            deliveryFee: serverQuote.deliveryFee,
            platformFee: serverQuote.platformFee,
            taxes: serverQuote.gst,
            discount: serverQuote.discount,
            grandTotal: serverQuote.totalAmount,
          }
        : bill,
    [serverQuote, bill]
  );
  const unavailableItems = useMemo(() => getUnavailableCartItems(items), [items]);
  const couponEligibility = useMemo(
    () => (appliedCoupon ? validateCouponForSubtotal(appliedCoupon, bill.itemTotal) : null),
    [appliedCoupon, bill.itemTotal]
  );

  const refreshQuote = useCallback(async () => {
    const ordersBaseUrl = getOrdersApiBaseUrl();
    if (!ordersBaseUrl || !restaurant?.id || items.length === 0) {
      setServerQuote(null);
      return;
    }
    setIsQuoteLoading(true);
    try {
      const res = await requestOrderQuote({
        restaurantId: restaurant.id,
        items: items.map((i) => ({
          dishId: i.menuItem.id,
          quantity: i.quantity,
          addons: i.selectedCustomisations?.map((c) => c.optionName) ?? null,
        })),
        couponCode: couponEligibility?.valid ? appliedCoupon?.code : null,
      });
      if (res.ok) {
        setServerQuote(res.quote);
      }
    } finally {
      setIsQuoteLoading(false);
    }
  }, [restaurant?.id, items, couponEligibility?.valid, appliedCoupon?.code]);

  useEffect(() => {
    void fetchAddressesRemote(user?.phone || '');
  }, [fetchAddressesRemote, user?.phone]);

  useEffect(() => {
    void refreshQuote();
  }, [refreshQuote]);

  const openAddressModal = () => {
    setAddrFormError(null);
    if (selectedAddress) {
      setAddrLabel(selectedAddress.label);
      setAddrLine(selectedAddress.addressLine);
      setAddrCity(selectedAddress.city);
      setAddrPincode(selectedAddress.pincode);
      setAddrPhone(sanitizePhoneDigits(selectedAddress.contactPhone));
    } else {
      setAddrLabel('Home');
      setAddrLine('');
      setAddrCity('');
      setAddrPincode('');
      setAddrPhone(user?.phone ? sanitizePhoneDigits(user.phone) : '');
    }
    setAddressModalOpen(true);
  };

  const handleSaveAddress = async () => {
    const res = await saveAddressRemote({
      label: addrLabel,
      addressLine: addrLine,
      city: addrCity,
      pincode: addrPincode,
      contactPhone: addrPhone,
    });
    if (!res.ok) {
      setAddrFormError(res.errors?.[0] || 'Please check your address details.');
      return;
    }
    setAddrFormError(null);
    setCheckoutError(null);
    setAddressModalOpen(false);
  };

  const handlePlaceOrder = async () => {
    if (isSubmitting || submittingRef.current) return;
    setCheckoutError(null);

    if (items.length === 0) {
      Alert.alert('Empty Cart', 'Please add items to your cart before placing an order.');
      return;
    }

    if (unavailableItems.length > 0) {
      const msg = 'Some items in your cart are unavailable. Please remove them in Cart first.';
      setCheckoutError(msg);
      Alert.alert('Unavailable Items', msg);
      return;
    }

    const addressCheck = validateDeliveryAddress(selectedAddress);
    if (!addressCheck.valid || !selectedAddress) {
      const msg = addressCheck.errors[0] || 'Please add a valid delivery address.';
      setCheckoutError(msg);
      Alert.alert('Delivery Address Required', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add / Edit Address', onPress: openAddressModal },
      ]);
      return;
    }

    const paymentCheck = validatePaymentMethodSelection({
      paymentMethod: selectedPayment,
      walletBalance: wallet.totalBalance,
      grandTotal: effectivePricing.grandTotal,
      isGatewayConfigured: IS_PAYMENT_GATEWAY_CONFIGURED,
    });

    if (!paymentCheck.valid) {
      setCheckoutError(paymentCheck.message || 'Invalid payment method.');
      if (paymentCheck.code === 'INSUFFICIENT_WALLET') {
        Alert.alert(
          'Insufficient Meal Pass Balance',
          `${paymentCheck.message} Add money to your Meal Pass wallet to continue.`,
          [
            { text: 'Open Meal Pass', onPress: () => router.push('/meal-pass') },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
      } else {
        Alert.alert('Payment Method Unavailable', paymentCheck.message || 'Select another method.');
      }
      return;
    }

    const ordersBaseUrl = getOrdersApiBaseUrl();
    if (!__DEV__ && !ordersBaseUrl) {
      const msg =
        'Order placement service is currently unavailable. Your cart and wallet balance remain unchanged.';
      setCheckoutError(msg);
      Alert.alert('Order Service Unavailable', msg);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      let orderId = `Z${Math.floor(100000 + Math.random() * 900000)}`;
      let confirmedOtp = __DEV__ ? '4821' : '';
      let confirmedTotal = effectivePricing.grandTotal;
      let confirmedPricing = effectivePricing;

      if (ordersBaseUrl) {
        if (!restaurant?.id) {
          setCheckoutError('Restaurant information is missing.');
          return;
        }
        const formattedAddress = [
          selectedAddress.label,
          selectedAddress.addressLine,
          selectedAddress.city,
          selectedAddress.pincode,
        ]
          .filter(Boolean)
          .join(', ');

        const cloudRes = await createCloudOrder({
          restaurantId: restaurant.id,
          items: items.map((i) => ({
            dishId: i.menuItem.id,
            quantity: i.quantity,
            addons: i.selectedCustomisations?.map((c) => c.optionName) ?? null,
          })),
          address: formattedAddress,
          couponCode: couponEligibility?.valid ? appliedCoupon?.code : null,
          idempotencyKey: `chk_${restaurant.id}_${items.map((i) => `${i.menuItem.id}x${i.quantity}`).join('_')}_${Math.floor(Date.now() / 60000)}`,
        });

        if (!cloudRes.ok) {
          setCheckoutError(cloudRes.message);
          Alert.alert('Order Failed', cloudRes.message);
          return;
        }

        orderId = cloudRes.data.order.id;
        confirmedOtp = cloudRes.data.order.deliveryOtp || '';
        confirmedTotal = cloudRes.data.order.totalAmount;
        if (cloudRes.data.quote) {
          confirmedPricing = {
            itemTotal: cloudRes.data.quote.subtotal,
            deliveryFee: cloudRes.data.quote.deliveryFee,
            platformFee: cloudRes.data.quote.platformFee,
            taxes: cloudRes.data.quote.gst,
            discount: cloudRes.data.quote.discount,
            grandTotal: cloudRes.data.quote.totalAmount,
          };
        }
      } else {
        // __DEV__ local flow only
        await new Promise((res) => setTimeout(res, 600));
      }

      if (selectedPayment === 'WALLET') {
        const debitRes = debitWallet({
          customerId,
          amount: confirmedTotal,
          orderReference: orderId,
          description: `Order #${orderId} (${restaurant?.name || 'Zisti'})`,
        });
        if (!debitRes.debited) {
          const msg = debitRes.error || 'Unable to debit wallet. Your cart is preserved.';
          setCheckoutError(msg);
          Alert.alert('Wallet Error', msg);
          return;
        }
      }

      if (
        appliedCoupon &&
        couponEligibility?.valid &&
        rewardCodes.some((r) => r.code === appliedCoupon.code)
      ) {
        const redeemRes = redeemCode({
          customerId,
          code: appliedCoupon.code,
          orderReference: orderId,
          orderAmount: confirmedPricing.itemTotal,
        });
        if (!redeemRes.success) {
          Alert.alert('Reward Code Error', redeemRes.error || 'Reward code is no longer valid.');
          return;
        }
      }

      const currentUser = useAuthStore.getState().user;
      const newOrder = {
        id: orderId,
        customerId: currentUser?.id || customerId,
        customerName: currentUser?.name || 'Customer',
        customerPhone: selectedAddress.contactPhone || currentUser?.phone || '',
        deliveryAddress: {
          label: selectedAddress.label,
          addressLine: selectedAddress.addressLine,
          city: selectedAddress.city,
          pincode: selectedAddress.pincode,
          coordinates: selectedAddress.coordinates || { latitude: 12.9121, longitude: 77.6446 },
        },
        restaurant: {
          id: restaurant?.id || 'rest-1',
          name: restaurant?.name || 'Spice Villa',
          address: restaurant?.address.fullAddress || '',
          coordinates: restaurant?.address.coordinates || { latitude: 12.9165, longitude: 77.6512 },
        },
        items: [...items],
        pricing: confirmedPricing,
        couponApplied: couponEligibility?.valid ? appliedCoupon : null,
        paymentMethod: selectedPayment,
        status: 'ORDER_PLACED' as const,
        otp: confirmedOtp,
        placedAt: 'Just now',
        estimatedDeliveryTime: restaurant?.deliveryTimeMins || '30-40 mins',
        deliveryPartner: {
          id: 'DP-6087',
          name: 'Vikram Singh',
          phone: '+91 98765 01234',
          rating: 4.9,
          vehicleNumber: 'KA 01 EK 8842',
          currentLocation: { latitude: 12.9145, longitude: 77.648 },
        },
      };

      setActiveOrder(newOrder);
      clearCart();
      router.replace({
        pathname: '/tracking/[orderId]',
        params: { orderId: newOrder.id },
      });
    } catch (_err) {
      const msg = 'Network error while placing order. Your cart has been preserved.';
      setCheckoutError(msg);
      Alert.alert('Connection Error', msg);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 32 }} />
        </View>
        <View style={styles.emptyBox}>
          <Ionicons name="bag-outline" size={56} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>Your Cart is Empty</Text>
          <Text style={styles.emptySub}>Add dishes from a restaurant before checking out.</Text>
          <TouchableOpacity style={styles.browseBtn} onPress={() => router.replace('/(tabs)')}>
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
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Delivery Address Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Delivery Address</Text>
            <TouchableOpacity onPress={openAddressModal}>
              <Text style={styles.changeActionText}>
                {selectedAddress ? 'Change' : 'Add Address'}
              </Text>
            </TouchableOpacity>
          </View>

          {selectedAddress ? (
            <View style={styles.addressRow}>
              <View style={styles.addressIconBox}>
                <Ionicons
                  name={
                    selectedAddress.label === 'Work'
                      ? 'briefcase'
                      : selectedAddress.label === 'Other'
                        ? 'location'
                        : 'home'
                  }
                  size={18}
                  color={COLORS.primary}
                />
              </View>
              <View style={styles.addressTextBox}>
                <Text style={styles.addressType}>{selectedAddress.label}</Text>
                <Text style={styles.addressFull}>
                  {selectedAddress.addressLine}, {selectedAddress.city} - {selectedAddress.pincode}
                </Text>
                <Text style={styles.addressPhone}>{selectedAddress.contactPhone}</Text>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.missingAddrBox} onPress={openAddressModal}>
              <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
              <Text style={styles.missingAddrText}>
                Tap to add your delivery address, PIN code & contact number
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Order Items Preview */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Order Items ({items.reduce((s, i) => s + i.quantity, 0)})
          </Text>
          {items.map((cartItem) => {
            const key =
              cartItem.cartItemKey ||
              buildCartItemKey(cartItem.menuItem.id, cartItem.selectedCustomisations);
            const addons = (cartItem.selectedCustomisations ?? [])
              .map((c) => c.optionName)
              .join(' • ');
            return (
              <View key={key} style={styles.orderItemLine}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.orderItemName}>
                    {cartItem.quantity} × {cartItem.menuItem.name}
                  </Text>
                  {addons ? <Text style={styles.orderItemAddons}>{addons}</Text> : null}
                </View>
                <Text style={styles.orderItemPrice}>
                  {formatINR(getCartItemUnitPrice(cartItem) * cartItem.quantity)}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Payment Methods Section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Payment Method</Text>

          {(
            [
              {
                key: 'UPI' as const,
                icon: 'phone-portrait-outline' as const,
                title: 'UPI (GPay, PhonePe, Paytm)',
                sub: IS_PAYMENT_GATEWAY_CONFIGURED
                  ? 'Instant and secure transfer'
                  : 'Payment gateway not configured',
                disabled: !IS_PAYMENT_GATEWAY_CONFIGURED,
              },
              {
                key: 'CARD' as const,
                icon: 'card-outline' as const,
                title: 'Credit / Debit Card',
                sub: IS_PAYMENT_GATEWAY_CONFIGURED
                  ? 'Visa, MasterCard, RuPay'
                  : 'Payment gateway not configured',
                disabled: !IS_PAYMENT_GATEWAY_CONFIGURED,
              },
              {
                key: 'COD' as const,
                icon: 'cash-outline' as const,
                title: 'COD (Cash on Delivery)',
                sub: 'Pay at your doorstep',
                disabled: false,
              },
              {
                key: 'WALLET' as const,
                icon: 'wallet-outline' as const,
                title: 'Meal Pass Wallet',
                sub: `Available balance: ${formatINR(wallet.totalBalance)}`,
                disabled: false,
              },
            ] as const
          ).map((method, idx) => {
            const isSelected = selectedPayment === method.key;
            return (
              <TouchableOpacity
                key={method.key}
                style={[
                  styles.paymentOption,
                  idx === 3 && { borderBottomWidth: 0 },
                  isSelected && styles.paymentOptionSelected,
                  method.disabled && { opacity: 0.55 },
                ]}
                onPress={() => {
                  setCheckoutError(null);
                  setSelectedPayment(method.key);
                }}
              >
                <View style={styles.paymentLeft}>
                  <View style={styles.paymentIconBox}>
                    <Ionicons name={method.icon} size={20} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.paymentName}>{method.title}</Text>
                    <Text style={styles.paymentSub}>{method.sub}</Text>
                  </View>
                </View>
                <View style={styles.radioOuter}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Bill Summary */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Bill Summary</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item total</Text>
            <Text style={styles.billValue}>{formatINR(effectivePricing.itemTotal)}</Text>
          </View>
          {effectivePricing.discount > 0 && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: COLORS.success }]}>
                Discount ({appliedCoupon?.code})
              </Text>
              <Text style={[styles.billValue, { color: COLORS.success }]}>
                -{formatINR(effectivePricing.discount)}
              </Text>
            </View>
          )}
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery fee</Text>
            <Text style={styles.billValue}>
              {effectivePricing.deliveryFee === 0 ? 'FREE' : formatINR(effectivePricing.deliveryFee)}
            </Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Platform fee</Text>
            <Text style={styles.billValue}>{formatINR(effectivePricing.platformFee)}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>
              Taxes (5% GST){isQuoteLoading ? ' • Updating...' : ''}
            </Text>
            <Text style={styles.billValue}>{formatINR(effectivePricing.taxes)}</Text>
          </View>
          <View style={styles.billDivider} />
          <View style={styles.billTotalRow}>
            <Text style={styles.billTotalLabel}>Total Payable</Text>
            <Text style={styles.billTotalValue}>
              {formatINR(effectivePricing.grandTotal)}
            </Text>
          </View>
        </View>

        {checkoutError && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color="#B91C1C" />
            <Text style={styles.errorBannerText}>{checkoutError}</Text>
          </View>
        )}

        {/* Security badge */}
        <View style={styles.securityBox}>
          <Ionicons name="shield-checkmark" size={18} color={COLORS.success} />
          <Text style={styles.securityText}>
            Order details and cart totals verified before submission
          </Text>
        </View>
      </ScrollView>

      {/* Place Order CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.placeOrderBtn, isSubmitting && { opacity: 0.7 }]}
          disabled={isSubmitting}
          activeOpacity={0.9}
          onPress={handlePlaceOrder}
        >
          <View style={styles.placeOrderRow}>
            {isSubmitting && (
              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
            )}
            <Text style={styles.placeOrderText}>
              {isSubmitting
                ? 'Placing Order...'
                : `Place Order • ${formatINR(effectivePricing.grandTotal)}`}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Address Selection & Editor Modal */}
      <Modal
        visible={addressModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddressModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delivery Address</Text>
              <TouchableOpacity onPress={() => setAddressModalOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {addresses.length > 0 && (
                <View style={styles.savedList}>
                  <Text style={styles.subLabel}>SAVED ADDRESSES</Text>
                  {addresses.map((addr) => {
                    const active = addr.id === selectedAddressId;
                    return (
                      <TouchableOpacity
                        key={addr.id}
                        style={[styles.savedAddrCard, active && styles.savedAddrCardActive]}
                        onPress={() => {
                          selectAddress(addr.id);
                          setAddressModalOpen(false);
                        }}
                      >
                        <Text style={styles.savedAddrLabel}>{addr.label}</Text>
                        <Text style={styles.savedAddrText}>
                          {addr.addressLine}, {addr.city} - {addr.pincode}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.subLabel}>ADD NEW ADDRESS</Text>
              <View style={styles.labelChipRow}>
                {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                  <TouchableOpacity
                    key={lbl}
                    onPress={() => setAddrLabel(lbl)}
                    style={[styles.labelChip, addrLabel === lbl && styles.labelChipActive]}
                  >
                    <Text
                      style={[
                        styles.labelChipText,
                        addrLabel === lbl && styles.labelChipTextActive,
                      ]}
                    >
                      {lbl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.modalInput}
                placeholder="Flat / House No., Building, Street"
                value={addrLine}
                onChangeText={setAddrLine}
              />
              <View style={styles.twoCol}>
                <TextInput
                  style={[styles.modalInput, { flex: 1 }]}
                  placeholder="City"
                  value={addrCity}
                  onChangeText={setAddrCity}
                />
                <TextInput
                  style={[styles.modalInput, { flex: 1 }]}
                  placeholder="6-digit PIN"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={addrPincode}
                  onChangeText={(t) => setAddrPincode(t.replace(/\D/g, '').slice(0, 6))}
                />
              </View>
              <TextInput
                style={styles.modalInput}
                placeholder="10-digit Contact Mobile"
                keyboardType="phone-pad"
                maxLength={10}
                value={addrPhone}
                onChangeText={(t) => setAddrPhone(sanitizePhoneDigits(t))}
              />

              {addrFormError && <Text style={styles.modalError}>{addrFormError}</Text>}

              <TouchableOpacity style={styles.saveAddrBtn} onPress={handleSaveAddress}>
                <Text style={styles.saveAddrBtnText}>Save & Use Address</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  changeActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  addressIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  addressTextBox: {
    flex: 1,
  },
  addressType: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addressFull: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  addressPhone: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  missingAddrBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  missingAddrText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  orderItemLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  orderItemName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  orderItemAddons: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  orderItemPrice: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  paymentOptionSelected: {
    backgroundColor: '#FFF1F2',
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  paymentIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  paymentName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  paymentSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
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
  billDivider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: 10,
  },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  billTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  billTotalValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  securityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  securityText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  bottomBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  placeOrderBtn: {
    minHeight: 50,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  placeOrderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 14,
  },
  emptySub: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  browseBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  savedList: {
    marginBottom: 16,
    gap: 8,
  },
  savedAddrCard: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  savedAddrCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFF1F2',
  },
  savedAddrLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  savedAddrText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  labelChipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  labelChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  labelChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  labelChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  labelChipTextActive: {
    color: '#FFFFFF',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  modalError: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 10,
  },
  saveAddrBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  saveAddrBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
