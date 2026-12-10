import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useCartStore } from '../store/cartStore';
import { useOrderStore } from '../store/orderStore';
import { useAuthStore } from '../store/authStore';

type PaymentType = 'UPI' | 'CARD' | 'COD' | 'WALLET';

export default function CheckoutScreen() {
  const router = useRouter();
  const { getBill, clearCart, items, restaurant } = useCartStore();
  const { setActiveOrder } = useOrderStore();

  const [selectedPayment, setSelectedPayment] = useState<PaymentType>('UPI');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const bill = getBill();
  const displayAmount = bill.grandTotal > 0 ? bill.grandTotal : 233;

  const handlePlaceOrder = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      // Create new active order
      const currentUser = useAuthStore.getState().user;
      const newOrder = {
        id: `Z${Math.floor(100000 + Math.random() * 900000)}`,
        customerId: currentUser?.id || 'cust-101',
        customerName: currentUser?.name || 'Rahul Sharma',
        customerPhone: currentUser?.phone || '+91 98765 43210',
        deliveryAddress: {
          label: 'Home',
          addressLine: '123, 4th Cross, HSR Layout',
          city: 'Bangalore',
          pincode: '560102',
          coordinates: { latitude: 12.9121, longitude: 77.6446 },
        },
        restaurant: {
          id: restaurant?.id || 'rest-1',
          name: restaurant?.name || 'Spice Villa',
          address: restaurant?.address.fullAddress || '14th Main, Sector 4, HSR Layout, Bangalore',
          coordinates: restaurant?.address.coordinates || { latitude: 12.9165, longitude: 77.6512 },
        },
        items: [...items],
        pricing: bill,
        paymentMethod: selectedPayment,
        status: 'OUT_FOR_DELIVERY' as const,
        otp: '4821',
        placedAt: '12:15 PM',
        estimatedDeliveryTime: '12:55 PM',
        deliveryPartner: {
          id: 'DP-6087',
          name: 'Vikram Singh',
          phone: '+91 98765 01234',
          rating: 4.9,
          vehicleNumber: 'KA 01 EK 8842',
          currentLocation: { latitude: 12.9145, longitude: 77.6480 },
        },
      };

      setActiveOrder(newOrder);
      clearCart();
      setIsSubmitting(false);

      router.replace({
        pathname: '/tracking/[orderId]',
        params: { orderId: newOrder.id },
      });
    }, 800);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Delivery Address Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <TouchableOpacity onPress={() => Alert.alert('Address', 'Address selection modal')}>
              <Text style={styles.changeActionText}>Change</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.addressRow}>
            <View style={styles.addressIconBox}>
              <Ionicons name="home" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.addressTextBox}>
              <Text style={styles.addressType}>Home</Text>
              <Text style={styles.addressFull}>
                123, 4th Cross, HSR Layout, Bangalore - 560102
              </Text>
            </View>
          </View>
        </View>

        {/* Payment Methods Section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Payment Method</Text>

          {/* UPI */}
          <TouchableOpacity
            style={styles.paymentOption}
            onPress={() => setSelectedPayment('UPI')}
          >
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIconBox}>
                <Ionicons name="phone-portrait-outline" size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.paymentName}>UPI (GPay, PhonePe, Paytm)</Text>
                <Text style={styles.paymentSub}>Instant and secure transfer</Text>
              </View>
            </View>
            <View style={styles.radioOuter}>
              {selectedPayment === 'UPI' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>

          {/* Credit / Debit Card */}
          <TouchableOpacity
            style={styles.paymentOption}
            onPress={() => setSelectedPayment('CARD')}
          >
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIconBox}>
                <Ionicons name="card-outline" size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.paymentName}>Credit / Debit Card</Text>
                <Text style={styles.paymentSub}>Visa, MasterCard, RuPay</Text>
              </View>
            </View>
            <View style={styles.radioOuter}>
              {selectedPayment === 'CARD' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>

          {/* COD */}
          <TouchableOpacity
            style={styles.paymentOption}
            onPress={() => setSelectedPayment('COD')}
          >
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIconBox}>
                <Ionicons name="cash-outline" size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.paymentName}>COD (Cash on Delivery)</Text>
                <Text style={styles.paymentSub}>Pay at your doorstep</Text>
              </View>
            </View>
            <View style={styles.radioOuter}>
              {selectedPayment === 'COD' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>

          {/* Zisti Wallet */}
          <TouchableOpacity
            style={styles.paymentOption}
            onPress={() => setSelectedPayment('WALLET')}
          >
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIconBox}>
                <Ionicons name="wallet-outline" size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.paymentName}>Wallet</Text>
                <Text style={styles.paymentSub}>Balance: ₹0</Text>
              </View>
            </View>
            <View style={styles.radioOuter}>
              {selectedPayment === 'WALLET' && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        {/* Security badge */}
        <View style={styles.securityBox}>
          <Ionicons name="shield-checkmark" size={18} color={COLORS.success} />
          <Text style={styles.securityText}>
            100% Safe and Secure Payment with 256-bit Encryption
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
          <Text style={styles.placeOrderText}>
            {isSubmitting ? 'Placing Order...' : `Place Order • ${formatINR(displayAmount)}`}
          </Text>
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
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
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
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
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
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
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  paymentSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  securityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  securityText: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  bottomBar: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  placeOrderBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  placeOrderText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
