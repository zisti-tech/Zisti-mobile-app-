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
import { COLORS, SCHOOL_OFFICE_PLANS, formatINR } from '@zisti/shared';
import { VegBadge } from '../../components/VegBadge';
import { useAuthStore } from '../../store/authStore';
import { usePackagesStore } from '../../store/packagesStore';

export default function SchoolOfficeLunchScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const { schoolOfficeOrders, createSchoolOfficeOrder } = usePackagesStore();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'SCHOOL' | 'OFFICE'>('ALL');
  const [selectedPlanId, setSelectedPlanId] = useState(SCHOOL_OFFICE_PLANS[0].id);
  const [frequency, setFrequency] = useState<'DAILY' | 'RECURRING'>('DAILY');
  const [recurringDays, setRecurringDays] = useState(22);
  const [organizationName, setOrganizationName] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState(
    'HSR Layout Sector 2, Bangalore'
  );
  const [boxCount, setBoxCount] = useState('1');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [deliveryTime, setDeliveryTime] = useState('12:30 PM');

  const visiblePlans = SCHOOL_OFFICE_PLANS.filter((p) =>
    categoryFilter === 'ALL' ? true : p.category === categoryFilter
  );
  const selectedPlan =
    SCHOOL_OFFICE_PLANS.find((p) => p.id === selectedPlanId) || SCHOOL_OFFICE_PLANS[0];

  const boxesNum = Math.max(1, Number(boxCount) || 1);
  const daysMultiplier = frequency === 'RECURRING' ? recurringDays : 1;
  const totalPrice = selectedPlan.pricePerBox * boxesNum * daysMultiplier;

  const handleSubmit = () => {
    const res = createSchoolOfficeOrder({
      customerId,
      planId: selectedPlan.id,
      frequency,
      recurringDays: frequency === 'RECURRING' ? recurringDays : undefined,
      organizationName,
      deliveryLocation,
      boxCount: boxesNum,
      deliveryDate,
      deliveryTime,
    });

    if (res.success && res.order) {
      Alert.alert(
        'Lunch Box Request Confirmed!',
        `${res.order.boxCount}x ${res.order.planName} scheduled for ${res.order.organizationName} (${res.order.frequency}). Total: ${formatINR(res.order.totalPrice)}.`
      );
    } else {
      Alert.alert('Missing Details', res.error || 'Please enter all required details.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>School / Office Lunch Box</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Category Switch */}
        <View style={styles.filterRow}>
          {(['ALL', 'SCHOOL', 'OFFICE'] as const).map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.filterPill, categoryFilter === cat && styles.filterPillActive]}
              onPress={() => setCategoryFilter(cat)}
            >
              <Text
                style={[styles.filterText, categoryFilter === cat && styles.filterTextActive]}
              >
                {cat === 'ALL' ? 'All Plans' : cat === 'SCHOOL' ? 'School Boxes' : 'Office Boxes'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {schoolOfficeOrders.length > 0 && (
          <View style={styles.confirmedCard}>
            <Text style={styles.confirmedTitle}>
              Active Request: #{schoolOfficeOrders[0].id} • {schoolOfficeOrders[0].organizationName}
            </Text>
            <Text style={styles.confirmedSub}>
              {schoolOfficeOrders[0].boxCount} Boxes • {schoolOfficeOrders[0].frequency} • {formatINR(schoolOfficeOrders[0].totalPrice)}
            </Text>
          </View>
        )}

        {/* Meal Plans */}
        {visiblePlans.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          return (
            <TouchableOpacity
              key={plan.id}
              activeOpacity={0.9}
              onPress={() => setSelectedPlanId(plan.id)}
              style={[styles.planCard, isSelected && styles.planCardSelected]}
            >
              <View style={styles.planTopRow}>
                <View style={styles.planTitleRow}>
                  <VegBadge isVeg={plan.isVeg} size={14} />
                  <Text style={styles.catTag}>{plan.category}</Text>
                </View>
                <Text style={styles.priceText}>{formatINR(plan.pricePerBox)} / box</Text>
              </View>
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planDesc}>{plan.description}</Text>
              <Text style={styles.sampleItems}>{plan.sampleItems.join(' • ')}</Text>
            </TouchableOpacity>
          );
        })}

        {/* Order / Subscription Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Individual or Group Requirement</Text>

          <Text style={styles.inputLabel}>Requirement Type</Text>
          <View style={styles.freqRow}>
            {(['DAILY', 'RECURRING'] as const).map((freq) => (
              <TouchableOpacity
                key={freq}
                style={[styles.freqBtn, frequency === freq && styles.freqBtnActive]}
                onPress={() => setFrequency(freq)}
              >
                <Text style={[styles.freqText, frequency === freq && styles.freqTextActive]}>
                  {freq === 'DAILY' ? 'Single / Daily' : 'Recurring (22 Days)'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {frequency === 'RECURRING' && (
            <View style={styles.daysPresets}>
              {[5, 15, 22].map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[styles.dayChip, recurringDays === d && styles.dayChipActive]}
                  onPress={() => setRecurringDays(d)}
                >
                  <Text style={[styles.dayChipText, recurringDays === d && { color: COLORS.primary }]}>
                    {d} Days
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={styles.inputLabel}>School / Office Name</Text>
          <TextInput
            style={styles.textInput}
            value={organizationName}
            onChangeText={setOrganizationName}
            placeholder="e.g. Delhi Public School / Infosys Campus"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.inputLabel}>Delivery Location</Text>
          <TextInput
            style={styles.textInput}
            value={deliveryLocation}
            onChangeText={setDeliveryLocation}
            placeholder="Gate / Building / Campus Address"
          />

          <Text style={styles.inputLabel}>Number of Lunch Boxes</Text>
          <View style={styles.boxRow}>
            <TextInput
              style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
              keyboardType="number-pad"
              value={boxCount}
              onChangeText={setBoxCount}
            />
            {[1, 5, 10, 25].map((cnt) => (
              <TouchableOpacity
                key={cnt}
                style={styles.quickBoxBtn}
                onPress={() => setBoxCount(String(cnt))}
              >
                <Text style={styles.quickBoxText}>{cnt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.inputLabel, { marginTop: 12 }]}>Delivery Date (YYYY-MM-DD)</Text>
          <TextInput style={styles.textInput} value={deliveryDate} onChangeText={setDeliveryDate} />

          <Text style={styles.inputLabel}>Delivery Time Slot</Text>
          <View style={styles.freqRow}>
            {['11:30 AM', '12:30 PM', '01:15 PM'].map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.freqBtn, deliveryTime === t && styles.freqBtnActive]}
                onPress={() => setDeliveryTime(t)}
              >
                <Text style={[styles.freqText, deliveryTime === t && styles.freqTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.priceSummary}>
            <Text style={styles.summaryFormula}>
              {boxesNum} box(es) × {formatINR(selectedPlan.pricePerBox)} × {daysMultiplier} day(s)
            </Text>
            <Text style={styles.summaryTotal}>{formatINR(totalPrice)}</Text>
          </View>

          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
            <Text style={styles.submitBtnText}>
              Submit Lunch Box Request • {formatINR(totalPrice)}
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
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterPillActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  filterText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary },
  filterTextActive: { color: COLORS.primary },
  confirmedCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  confirmedTitle: { fontSize: 13.5, fontWeight: '800', color: '#15803D' },
  confirmedSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  planCardSelected: { borderColor: COLORS.primary, backgroundColor: '#FFF9FA' },
  planTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catTag: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSecondary,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceText: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
  planName: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginTop: 8 },
  planDesc: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 4 },
  sampleItems: { fontSize: 12, color: COLORS.textMuted, marginTop: 8 },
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
  freqRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  freqBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  freqBtnActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  freqText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  freqTextActive: { color: COLORS.primary, fontWeight: '700' },
  daysPresets: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  dayChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  dayChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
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
  boxRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quickBoxBtn: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  quickBoxText: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  priceSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    marginTop: 6,
    marginBottom: 14,
  },
  summaryFormula: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600' },
  summaryTotal: { fontSize: 18, fontWeight: '900', color: COLORS.primary },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
