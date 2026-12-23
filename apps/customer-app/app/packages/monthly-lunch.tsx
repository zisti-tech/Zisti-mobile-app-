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
import { COLORS, MONTHLY_LUNCH_PLANS, formatINR } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';
import { usePackagesStore } from '../../store/packagesStore';

export default function MonthlyLunchBoxScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const { monthlySubscriptions, subscribeMonthlyLunch } = usePackagesStore();

  const [selectedPlanId, setSelectedPlanId] = useState(MONTHLY_LUNCH_PLANS[0].id);
  const [mealPreference, setMealPreference] = useState<'VEG' | 'NON_VEG'>('VEG');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [deliveryAddress, setDeliveryAddress] = useState(
    '123, 4th Cross, HSR Layout, Bangalore - 560102'
  );

  const selectedPlan =
    MONTHLY_LUNCH_PLANS.find((p) => p.id === selectedPlanId) || MONTHLY_LUNCH_PLANS[0];

  const handleSubscribe = () => {
    const res = subscribeMonthlyLunch({
      customerId,
      planId: selectedPlan.id,
      startDate,
      deliveryAddress,
      mealPreference: selectedPlan.isVegOnly ? 'VEG' : mealPreference,
    });

    if (res.success && res.subscription) {
      Alert.alert(
        'Subscription Active!',
        `${res.subscription.planName} starts on ${res.subscription.startDate} and ends on ${res.subscription.endDate}.`
      );
    } else {
      Alert.alert('Cannot Subscribe', res.error || 'Please check your details.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Monthly Lunch Box</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Active Subscriptions */}
        {monthlySubscriptions.length > 0 && (
          <View style={styles.activeSubCard}>
            <View style={styles.activeTopRow}>
              <Text style={styles.activeSectionLabel}>YOUR ACTIVE SUBSCRIPTION</Text>
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>{monthlySubscriptions[0].status}</Text>
              </View>
            </View>
            <Text style={styles.activePlanTitle}>{monthlySubscriptions[0].planName}</Text>
            <Text style={styles.activeDates}>
              Start: {monthlySubscriptions[0].startDate} • End: {monthlySubscriptions[0].endDate}
            </Text>
            <Text style={styles.activeMeta}>
              Preference: {monthlySubscriptions[0].mealPreference} • {monthlySubscriptions[0].durationDays} Days
            </Text>
          </View>
        )}

        {/* Plan Selector */}
        <Text style={styles.sectionHeading}>Choose Your Monthly Plan</Text>
        {MONTHLY_LUNCH_PLANS.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          return (
            <TouchableOpacity
              key={plan.id}
              activeOpacity={0.88}
              onPress={() => setSelectedPlanId(plan.id)}
              style={[styles.planCard, isSelected && styles.planCardSelected]}
            >
              <View style={styles.planTopRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  {plan.highlightBadge && (
                    <View style={styles.highlightPill}>
                      <Text style={styles.highlightText}>{plan.highlightBadge}</Text>
                    </View>
                  )}
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planSubtitle}>{plan.subtitle}</Text>
                </View>
                <View style={styles.priceBox}>
                  <Text style={styles.planPrice}>{formatINR(plan.price)}</Text>
                  <Text style={styles.planDuration}>{plan.durationDays} Days</Text>
                </View>
              </View>

              <Text style={styles.mealsDetail}>{plan.mealsPerDay}</Text>
            </TouchableOpacity>
          );
        })}

        {/* Daily Menu Preview */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Rotating Daily Menu ({selectedPlan.name})</Text>
          {selectedPlan.dailyMenuPreview.map((row) => (
            <View key={row.day} style={styles.menuRow}>
              <View style={styles.dayBadge}>
                <Text style={styles.dayText}>{row.day}</Text>
              </View>
              <Text style={styles.menuText}>{row.menu}</Text>
            </View>
          ))}
        </View>

        {/* Subscription Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Subscription Details</Text>

          {!selectedPlan.isVegOnly && (
            <>
              <Text style={styles.inputLabel}>Meal Preference</Text>
              <View style={styles.prefRow}>
                {(['VEG', 'NON_VEG'] as const).map((pref) => (
                  <TouchableOpacity
                    key={pref}
                    style={[styles.prefBtn, mealPreference === pref && styles.prefBtnActive]}
                    onPress={() => setMealPreference(pref)}
                  >
                    <Text
                      style={[styles.prefText, mealPreference === pref && styles.prefTextActive]}
                    >
                      {pref === 'VEG' ? 'Pure Veg' : 'Non-Veg Included'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={styles.inputLabel}>Start Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.textInput}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="YYYY-MM-DD"
          />

          <Text style={styles.inputLabel}>Delivery Address</Text>
          <TextInput
            style={[styles.textInput, { minHeight: 60 }]}
            value={deliveryAddress}
            onChangeText={setDeliveryAddress}
            multiline
            placeholder="Enter full delivery address"
          />

          <TouchableOpacity style={styles.subscribeBtn} onPress={handleSubscribe}>
            <Text style={styles.subscribeBtnText}>
              Subscribe Now • {formatINR(selectedPlan.price)} ({selectedPlan.durationDays} Days)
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
  activeSubCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
  },
  activeTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activeSectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#15803D', letterSpacing: 0.5 },
  activeBadge: { backgroundColor: '#16A34A', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  activeBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  activePlanTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginTop: 6 },
  activeDates: { fontSize: 13, fontWeight: '700', color: '#15803D', marginTop: 4 },
  activeMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  planCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFF9FA',
  },
  planTopRow: { flexDirection: 'row', justifyContent: 'space-between' },
  highlightPill: {
    backgroundColor: COLORS.primaryLight,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  highlightText: { fontSize: 10, fontWeight: '800', color: COLORS.primary },
  planName: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  planSubtitle: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  priceBox: { alignItems: 'flex-end' },
  planPrice: { fontSize: 18, fontWeight: '900', color: COLORS.primary },
  planDuration: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
  mealsDetail: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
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
  menuRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  dayBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 58,
    alignItems: 'center',
    marginRight: 10,
  },
  dayText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  menuText: { flex: 1, fontSize: 12.5, color: COLORS.textSecondary, lineHeight: 18 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6, marginTop: 6 },
  prefRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  prefBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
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
  subscribeBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  subscribeBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
