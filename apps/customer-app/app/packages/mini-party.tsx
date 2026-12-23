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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS, MINI_PARTY_PACKAGES, formatINR } from '@zisti/shared';
import { VegBadge } from '../../components/VegBadge';
import { useAuthStore } from '../../store/authStore';
import { usePackagesStore } from '../../store/packagesStore';

export default function MiniPartyBoxScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const { miniPartyOrders, createMiniPartyOrder } = usePackagesStore();

  const [selectedPkgId, setSelectedPkgId] = useState(MINI_PARTY_PACKAGES[0].id);
  const [guestCount, setGuestCount] = useState(12);
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [deliveryTime, setDeliveryTime] = useState('07:30 PM');
  const [deliveryAddress, setDeliveryAddress] = useState(
    '123, 4th Cross, HSR Layout, Bangalore - 560102'
  );
  const [specialInstructions, setSpecialInstructions] = useState('');

  const selectedPkg =
    MINI_PARTY_PACKAGES.find((p) => p.id === selectedPkgId) || MINI_PARTY_PACKAGES[0];

  const taxes = Math.round(selectedPkg.price * 0.05);
  const totalPrice = selectedPkg.price + taxes;

  const handleSelectPkg = (pkgId: string) => {
    setSelectedPkgId(pkgId);
    const found = MINI_PARTY_PACKAGES.find((p) => p.id === pkgId);
    if (found) setGuestCount(found.minGuests);
  };

  const handlePlacePartyOrder = () => {
    const res = createMiniPartyOrder({
      customerId,
      packageId: selectedPkg.id,
      guestCount,
      eventDate,
      deliveryTime,
      deliveryAddress,
      specialInstructions,
    });

    if (res.success && res.order) {
      Alert.alert(
        'Mini Party Box Confirmed!',
        `Order #${res.order.id} for ${res.order.guestCount} guests on ${res.order.eventDate} at ${res.order.deliveryTime}. Total: ${formatINR(res.order.totalPrice)}.`
      );
    } else {
      Alert.alert('Validation Error', res.error || 'Please verify your party details.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mini Party Box (10–20)</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroBanner}>
          <Text style={styles.heroTitle}>Kitty Party & Small Gathering Boxes</Text>
          <Text style={styles.heroSub}>
            Curated party platters & bulk combos for 10–20 guests with zero setup hassle.
          </Text>
        </View>

        {miniPartyOrders.length > 0 && (
          <View style={styles.confirmedCard}>
            <Text style={styles.confirmedTitle}>
              Latest Party Order: #{miniPartyOrders[0].id} ({miniPartyOrders[0].packageName})
            </Text>
            <Text style={styles.confirmedSub}>
              {miniPartyOrders[0].guestCount} Guests • {miniPartyOrders[0].eventDate} at {miniPartyOrders[0].deliveryTime} • {formatINR(miniPartyOrders[0].totalPrice)}
            </Text>
          </View>
        )}

        {/* Package Cards */}
        <Text style={styles.sectionHeading}>Select Package (10–20 Members)</Text>
        {MINI_PARTY_PACKAGES.map((pkg) => {
          const isSelected = pkg.id === selectedPkgId;
          return (
            <TouchableOpacity
              key={pkg.id}
              activeOpacity={0.9}
              onPress={() => handleSelectPkg(pkg.id)}
              style={[styles.pkgCard, isSelected && styles.pkgCardSelected]}
            >
              <View style={styles.pkgHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pkgGuestBadge}>{pkg.guestRangeLabel}</Text>
                  <Text style={styles.pkgName}>{pkg.name}</Text>
                </View>
                <Text style={styles.pkgPrice}>{formatINR(pkg.price)}</Text>
              </View>

              <View style={styles.itemsList}>
                {pkg.items.map((item, idx) => (
                  <View key={idx} style={styles.itemRow}>
                    <View style={styles.itemLeft}>
                      <VegBadge isVeg={item.isVeg} size={13} />
                      <Text style={styles.itemName}>{item.name}</Text>
                    </View>
                    <Text style={styles.itemQty}>{item.quantity}</Text>
                  </View>
                ))}
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Event & Delivery Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Event & Delivery Details</Text>

          <Text style={styles.inputLabel}>Number of Guests (10–20)</Text>
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setGuestCount((g) => Math.max(10, g - 1))}
            >
              <Text style={styles.stepBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.stepValue}>{guestCount} Members</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setGuestCount((g) => Math.min(20, g + 1))}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Event Date (YYYY-MM-DD)</Text>
          <TextInput style={styles.textInput} value={eventDate} onChangeText={setEventDate} />

          <Text style={styles.inputLabel}>Delivery Time</Text>
          <View style={styles.timeRow}>
            {['01:00 PM', '05:00 PM', '07:30 PM'].map((slot) => (
              <TouchableOpacity
                key={slot}
                style={[styles.timeChip, deliveryTime === slot && styles.timeChipActive]}
                onPress={() => setDeliveryTime(slot)}
              >
                <Text style={[styles.timeText, deliveryTime === slot && styles.timeTextActive]}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Delivery Address</Text>
          <TextInput
            style={[styles.textInput, { minHeight: 58 }]}
            value={deliveryAddress}
            onChangeText={setDeliveryAddress}
            multiline
          />

          <Text style={styles.inputLabel}>Special Instructions</Text>
          <TextInput
            style={styles.textInput}
            value={specialInstructions}
            onChangeText={setSpecialInstructions}
            placeholder="e.g. Mild spice, include extra plates & spoons"
            placeholderTextColor={COLORS.textMuted}
          />

          {/* Price Summary */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Package Price</Text>
              <Text style={styles.summaryValue}>{formatINR(selectedPkg.price)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>GST (5%)</Text>
              <Text style={styles.summaryValue}>{formatINR(taxes)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Bulk Delivery</Text>
              <Text style={[styles.summaryValue, { color: COLORS.success }]}>FREE</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalValue}>{formatINR(totalPrice)}</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.checkoutBtn} onPress={handlePlacePartyOrder}>
            <Text style={styles.checkoutBtnText}>
              Confirm Mini Party Box • {formatINR(totalPrice)}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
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
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  scrollContent: { padding: 16, gap: 14 },
  heroBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  heroSub: { color: '#FFE4E6', fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  confirmedCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  confirmedTitle: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },
  confirmedSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  pkgCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  pkgCardSelected: { borderColor: COLORS.primary, backgroundColor: '#FFF9FA' },
  pkgHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  pkgGuestBadge: { fontSize: 11, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase' },
  pkgName: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2 },
  pkgPrice: { fontSize: 18, fontWeight: '900', color: COLORS.primary },
  itemsList: { borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 10, gap: 8 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 },
  itemName: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '600', marginLeft: 8 },
  itemQty: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 12 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6, marginTop: 6 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 6,
    marginBottom: 10,
  },
  stepBtn: {
    width: 38,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  stepValue: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  textInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  timeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  timeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  timeChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  timeText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  timeTextActive: { color: COLORS.primary, fontWeight: '700' },
  summaryBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    marginTop: 6,
    marginBottom: 14,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryLabel: { fontSize: 13, color: COLORS.textSecondary },
  summaryValue: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 6 },
  totalLabel: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  totalValue: { fontSize: 17, fontWeight: '900', color: COLORS.primary },
  checkoutBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkoutBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
