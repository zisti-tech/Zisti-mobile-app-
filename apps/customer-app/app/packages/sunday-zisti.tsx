import React, { useMemo, useState } from 'react';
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
import { COLORS, SUNDAY_FAMILY_PACKAGE, formatINR } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';
import { usePackagesStore } from '../../store/packagesStore';

function getUpcomingSundays(count = 4): string[] {
  const sundays: string[] = [];
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 7 : 7 - day;
  d.setDate(d.getDate() + diff);
  for (let i = 0; i < count; i += 1) {
    sundays.push(d.toISOString().split('T')[0]);
    d.setDate(d.getDate() + 7);
  }
  return sundays;
}

export default function SundayWithZistiScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const { sundayFamilyOrders, createSundayFamilyOrder } = usePackagesStore();

  const upcomingSundays = useMemo(() => getUpcomingSundays(4), []);
  const [selectedSunday, setSelectedSunday] = useState(upcomingSundays[0]);
  const [foodPreference, setFoodPreference] = useState<
    'STANDARD_WITH_NON_VEG' | 'EXTRA_SPICY' | 'MILD_FAMILY'
  >('STANDARD_WITH_NON_VEG');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(
    '123, 4th Cross, HSR Layout, Bangalore - 560102'
  );

  const handleConfirmSundayOrder = () => {
    const res = createSundayFamilyOrder({
      customerId,
      sundayDate: selectedSunday,
      foodPreference,
      specialInstructions,
      deliveryAddress,
    });

    if (res.success && res.order) {
      Alert.alert(
        'Sunday with Zisti Confirmed!',
        `Order #${res.order.id} for 4 family members (Breakfast, Lunch & Dinner) scheduled for Sunday ${res.order.sundayDate}. Total: ${formatINR(res.order.totalPrice)}.`
      );
    } else {
      Alert.alert('Invalid Selection', res.error || 'Please choose a Sunday date and address.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sunday with Zisti</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Hero Package Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.familyPill}>
              <Ionicons name="people" size={14} color="#FFFFFF" />
              <Text style={styles.familyPillText}>FOR 4 FAMILY MEMBERS</Text>
            </View>
            <View style={styles.oneTimePill}>
              <Text style={styles.oneTimeText}>SUNDAY PACKAGE</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>{SUNDAY_FAMILY_PACKAGE.name}</Text>
          <Text style={styles.heroSubtitle}>{SUNDAY_FAMILY_PACKAGE.tagline}</Text>

          <View style={styles.priceBar}>
            <Text style={styles.priceLabel}>Complete Full-Day Family Price</Text>
            <Text style={styles.priceValue}>{formatINR(SUNDAY_FAMILY_PACKAGE.price)}</Text>
          </View>
        </View>

        {sundayFamilyOrders.length > 0 && (
          <View style={styles.confirmedCard}>
            <Text style={styles.confirmedTitle}>
              Booked: #{sundayFamilyOrders[0].id} for Sunday {sundayFamilyOrders[0].sundayDate}
            </Text>
            <Text style={styles.confirmedSub}>
              Includes Breakfast, Lunch (Non-Veg Included) & Dinner for 4 • {formatINR(sundayFamilyOrders[0].totalPrice)}
            </Text>
          </View>
        )}

        {/* Breakfast, Lunch & Dinner Menu */}
        <Text style={styles.sectionHeading}>Full-Day Sunday Menu</Text>
        {SUNDAY_FAMILY_PACKAGE.meals.map((meal) => (
          <View key={meal.slot} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <Text style={styles.mealSlot}>{meal.slot}</Text>
              {meal.hasNonVegOption && (
                <View style={styles.nonVegTag}>
                  <Text style={styles.nonVegTagText}>NON-VEG INCLUDED</Text>
                </View>
              )}
            </View>
            <Text style={styles.mealTitle}>{meal.title}</Text>
            {meal.nonVegHighlight && (
              <Text style={styles.nonVegHighlight}>🍗 {meal.nonVegHighlight}</Text>
            )}
            <View style={styles.mealItems}>
              {meal.items.map((line, i) => (
                <Text key={i} style={styles.mealItemLine}>
                  • {line}
                </Text>
              ))}
            </View>
          </View>
        ))}

        {/* Checkout Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule Your Sunday Feast</Text>

          <Text style={styles.inputLabel}>Select Sunday Delivery Date</Text>
          <View style={styles.sundayChips}>
            {upcomingSundays.map((sun) => (
              <TouchableOpacity
                key={sun}
                style={[styles.sundayChip, selectedSunday === sun && styles.sundayChipActive]}
                onPress={() => setSelectedSunday(sun)}
              >
                <Text
                  style={[
                    styles.sundayChipText,
                    selectedSunday === sun && styles.sundayChipTextActive,
                  ]}
                >
                  Sun, {sun}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Food Preferences</Text>
          <View style={styles.prefCol}>
            {[
              { key: 'STANDARD_WITH_NON_VEG', label: 'Standard (Includes Non-Veg Lunch)' },
              { key: 'MILD_FAMILY', label: 'Mild Spice (Kid & Elder Friendly)' },
              { key: 'EXTRA_SPICY', label: 'Extra Spicy & Authentic Masala' },
            ].map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.prefBtn, foodPreference === opt.key && styles.prefBtnActive]}
                onPress={() => setFoodPreference(opt.key as any)}
              >
                <Text
                  style={[
                    styles.prefText,
                    foodPreference === opt.key && styles.prefTextActive,
                  ]}
                >
                  {opt.label}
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
            placeholder="e.g. Ring doorbell gently, less oil"
            placeholderTextColor={COLORS.textMuted}
          />

          <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirmSundayOrder}>
            <Text style={styles.confirmBtnText}>
              Confirm Sunday Package • {formatINR(SUNDAY_FAMILY_PACKAGE.price)}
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
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 18,
  },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  familyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  familyPillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  oneTimePill: {
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  oneTimeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  heroSubtitle: { fontSize: 12.5, color: '#FFE4E6', marginTop: 4, lineHeight: 18 },
  priceBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  priceLabel: { fontSize: 12, fontWeight: '700', color: '#FFE4E6' },
  priceValue: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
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
  mealCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealSlot: { fontSize: 14, fontWeight: '900', color: COLORS.primary, textTransform: 'uppercase' },
  nonVegTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  nonVegTagText: { fontSize: 10, fontWeight: '800', color: COLORS.primary },
  mealTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginTop: 4 },
  nonVegHighlight: { fontSize: 12.5, fontWeight: '700', color: '#B91C1C', marginTop: 4 },
  mealItems: { marginTop: 8, gap: 4 },
  mealItemLine: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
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
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 10 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6, marginTop: 8 },
  sundayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  sundayChip: {
    width: '48%',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
  },
  sundayChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  sundayChipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary },
  sundayChipTextActive: { color: COLORS.primary },
  prefCol: { gap: 8, marginBottom: 8 },
  prefBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  prefBtnActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  prefText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  prefTextActive: { color: COLORS.primary, fontWeight: '700' },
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
  confirmBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
