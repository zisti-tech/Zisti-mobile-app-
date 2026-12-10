import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../../store/deliveryStore';

export default function DutyStatusScreen() {
  const router = useRouter();
  const {
    profile,
    isOnline,
    toggleDuty,
    showSimulatedOffer,
    activeDelivery,
  } = useDeliveryStore();

  const handleSimulateOffer = () => {
    showSimulatedOffer();
    router.push('/offer');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <Text style={styles.logoText}>Zisti</Text>
          <Text style={styles.deliveryBadge}>PARTNER</Text>
        </View>

        <TouchableOpacity style={styles.bellBtn}>
          <Ionicons name="notifications-outline" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Card */}
        <View style={styles.profileSection}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
            }}
            style={styles.avatar}
          />
          <Text style={styles.driverName}>{profile.name}</Text>
          <Text style={styles.driverId}>ID: {profile.id}</Text>

          {/* Big Duty Toggle CTA */}
          <TouchableOpacity
            style={[
              styles.dutyButton,
              isOnline ? styles.onlineBtn : styles.offlineBtn,
            ]}
            activeOpacity={0.88}
            onPress={toggleDuty}
          >
            <View style={styles.dutyIconCircle}>
              <Ionicons
                name={isOnline ? 'power' : 'power-outline'}
                size={18}
                color={isOnline ? COLORS.success : '#EF4444'}
              />
            </View>
            <Text style={styles.dutyBtnText}>
              {isOnline ? 'Go Offline' : 'Go Online'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.dutyStatusSubtext}>
            {isOnline
              ? '● You are online and ready to receive delivery offers'
              : '○ You are currently offline. Go online to start earning'}
          </Text>
        </View>

        {/* Daily Summary Card */}
        <View style={styles.statsCard}>
          <View style={styles.statColumn}>
            <Text style={styles.statLabel}>Today's Earnings</Text>
            <Text style={styles.statValue}>
              {formatINR(profile.totalEarningsToday)}
            </Text>
          </View>

          <View style={styles.vDivider} />

          <View style={styles.statColumn}>
            <Text style={styles.statLabel}>Deliveries</Text>
            <Text style={styles.statValue}>{profile.totalDeliveriesToday}</Text>
          </View>

          <View style={styles.vDivider} />

          <View style={styles.statColumn}>
            <Text style={styles.statLabel}>On-duty</Text>
            <Text style={styles.statValue}>{profile.onDutyHoursToday} hrs</Text>
          </View>
        </View>

        {/* Active Order Resume Card */}
        {activeDelivery && (
          <View style={styles.activeDeliveryCard}>
            <View style={styles.activeHeader}>
              <View style={styles.activeTag}>
                <Text style={styles.activeTagText}>ACTIVE TASK</Text>
              </View>
              <Text style={styles.activeOrderId}>#{activeDelivery.orderId}</Text>
            </View>

            <Text style={styles.activeTitle}>
              Pickup: {activeDelivery.pickupRestaurant}
            </Text>
            <Text style={styles.activeSubtitle}>
              Customer: {activeDelivery.customerName}
            </Text>

            <View style={styles.activeBtnRow}>
              <TouchableOpacity
                style={styles.navResumeBtn}
                onPress={() => router.push('/navigation')}
              >
                <Ionicons name="navigate" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.navResumeBtnText}>Resume Navigation</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.otpActionBtn}
                onPress={() => router.push('/complete')}
              >
                <Text style={styles.otpActionBtnText}>Enter OTP</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Testing / Simulation Section */}
        <View style={styles.simulationCard}>
          <View style={styles.simHeader}>
            <Ionicons name="flash" size={18} color="#D97706" />
            <Text style={styles.simTitle}>Developer Dispatch Test</Text>
          </View>
          <Text style={styles.simDescription}>
            Trigger a real-time incoming delivery offer (Spice Villa ➔ Koramangala, ₹62 payout) to test the 20s countdown popup.
          </Text>

          <TouchableOpacity
            style={styles.simActionBtn}
            onPress={handleSimulateOffer}
          >
            <Text style={styles.simActionBtnText}>
              Simulate New Delivery Offer ➔
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.primary,
    fontStyle: 'italic',
  },
  deliveryBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  bellBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  profileSection: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: COLORS.primary,
    marginBottom: 10,
  },
  driverName: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  driverId: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 16,
  },
  dutyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  onlineBtn: {
    backgroundColor: '#EF4444',
  },
  offlineBtn: {
    backgroundColor: COLORS.success,
  },
  dutyIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  dutyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dutyStatusSubtext: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 12,
    textAlign: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  vDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#EEEEEE',
  },
  activeDeliveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  activeTag: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#C2410C',
  },
  activeOrderId: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  activeTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  activeSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  activeBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  navResumeBtn: {
    flex: 1.2,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  navResumeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  otpActionBtn: {
    flex: 0.8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  otpActionBtnText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  simulationCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  simHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  simTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
    marginLeft: 6,
  },
  simDescription: {
    fontSize: 12.5,
    color: '#78350F',
    lineHeight: 18,
    marginBottom: 12,
  },
  simActionBtn: {
    backgroundColor: '#D97706',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  simActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
