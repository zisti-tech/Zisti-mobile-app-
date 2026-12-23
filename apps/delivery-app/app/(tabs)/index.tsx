import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../../store/deliveryStore';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  deliveryDispatchService,
  getDeliveryDispatchApiBaseUrl,
} from '../../services/deliveryDispatchService';
import {
  canPartnerGoOnDuty,
  getPartnerApprovalCopy,
} from '../../utils/partnerAuthValidation';
import { DELIVERY_THEME } from '../../utils/deliveryUiHelpers';
import { PartnerHeader } from '../../components/PartnerHeader';
import { AvailabilityCard } from '../../components/AvailabilityCard';
import { PerformanceStatCard } from '../../components/PerformanceStatCard';
import { ActiveDeliveryCard } from '../../components/ActiveDeliveryCard';

export default function DutyStatusScreen() {
  const router = useRouter();
  const {
    profile,
    isOnline,
    toggleDutyRemote,
    syncAvailability,
    refreshActiveAssignment,
    fetchAvailableOffers,
    availableOffers,
    isOffersLoading,
    offersError,
    setActiveOffer,
    activeDelivery,
  } = useDeliveryStore();
  const { partner, accessToken, isAuthenticated } = usePartnerAuthStore();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [remoteCompletedCount, setRemoteCompletedCount] = useState<number | null>(null);

  const loadDashboardData = useCallback(async () => {
    if (!getDeliveryDispatchApiBaseUrl() || !isAuthenticated || !accessToken) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        syncAvailability(),
        refreshActiveAssignment(),
        fetchAvailableOffers(),
        deliveryDispatchService
          .getDeliveryHistory(accessToken, { status: 'DELIVERED', limit: 50 })
          .then((res) => {
            if (res.ok) {
              setRemoteCompletedCount(res.data.deliveries.length);
            }
          }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    isAuthenticated,
    accessToken,
    syncAvailability,
    refreshActiveAssignment,
    fetchAvailableOffers,
  ]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const isApproved = Boolean(
    isAuthenticated && partner && canPartnerGoOnDuty(partner.accountStatus),
  );

  const restrictionReason = !isAuthenticated || !partner
    ? 'Sign in with an approved partner account to go online.'
    : !canPartnerGoOnDuty(partner.accountStatus)
    ? getPartnerApprovalCopy(partner.accountStatus).description
    : undefined;

  const displayName = partner?.name || profile?.name || null;
  const displayId = partner?.id || profile?.id || null;
  const displayAvatar = partner?.avatarUrl || profile?.avatarUrl || null;

  const handleToggleDuty = async () => {
    const res = await toggleDutyRemote();
    if (!res.ok && res.message) {
      Alert.alert('Duty Unavailable', res.message);
    }
  };

  const earningsValue = '--';
  const deliveriesValue =
    isAuthenticated && remoteCompletedCount !== null
      ? String(remoteCompletedCount)
      : '--';
  const hoursValue = '--';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* 1. Header */}
      <PartnerHeader
        partnerName={displayName}
        partnerId={displayId}
        avatarUrl={displayAvatar}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={loadDashboardData}
            tintColor={DELIVERY_THEME.primary}
            colors={[DELIVERY_THEME.primary]}
          />
        }
      >
        {/* 2. Online / Offline Availability Card */}
        <AvailabilityCard
          isOnline={isOnline}
          canGoOnline={isApproved}
          restrictionReason={restrictionReason}
          onToggle={handleToggleDuty}
        />

        {/* Available Delivery Requests (when online & no active trip) */}
        {isApproved && isOnline && !activeDelivery ? (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Available Delivery Requests</Text>
            {isOffersLoading && availableOffers.length === 0 ? (
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16 }}>
                <Text style={{ fontSize: 13, color: DELIVERY_THEME.textSecondary }}>
                  Checking for available delivery requests...
                </Text>
              </View>
            ) : offersError ? (
              <View style={{ backgroundColor: '#FEF2F2', borderRadius: 14, padding: 16, gap: 8 }}>
                <Text style={{ fontSize: 13, color: '#991B1B' }}>{offersError}</Text>
                <TouchableOpacity onPress={() => void fetchAvailableOffers()}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: DELIVERY_THEME.primary }}>
                    Retry
                  </Text>
                </TouchableOpacity>
              </View>
            ) : availableOffers.length === 0 ? (
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16 }}>
                <Text style={{ fontSize: 13, color: DELIVERY_THEME.textSecondary }}>
                  No delivery requests available right now. Pull down to refresh.
                </Text>
              </View>
            ) : (
              availableOffers.map((offerItem) => (
                <TouchableOpacity
                  key={offerItem.id}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: '#EEEEEE',
                    gap: 6,
                  }}
                  onPress={() => {
                    setActiveOffer(offerItem);
                    router.push({ pathname: '/offer', params: { offerId: offerItem.id } });
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: DELIVERY_THEME.textPrimary }}>
                      {offerItem.pickupRestaurantName}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: DELIVERY_THEME.primary }}>
                      {formatINR(offerItem.payout)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12.5, color: DELIVERY_THEME.textSecondary }} numberOfLines={1}>
                    Drop: {offerItem.dropArea || offerItem.dropCustomerName}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: DELIVERY_THEME.primary }}>
                    Tap to View & Accept →
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        ) : null}

        {/* 3. Today's Performance */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Today's Performance</Text>
          <View style={styles.statsRow}>
            <PerformanceStatCard
              icon="wallet-outline"
              label="Today's Earnings"
              value={earningsValue}
              accentColor={DELIVERY_THEME.success}
            />
            <PerformanceStatCard
              icon="checkmark-done-outline"
              label="Completed"
              value={deliveriesValue}
              accentColor={DELIVERY_THEME.primary}
            />
            <PerformanceStatCard
              icon="time-outline"
              label="Online Hours"
              value={hoursValue}
              accentColor="#2563EB"
            />
          </View>
          {!profile && (
            <Text style={styles.syncNote}>
              Live daily metrics will appear once synced with the partner backend.
            </Text>
          )}
        </View>

        {/* 4. Active Delivery */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Active Delivery</Text>
          <ActiveDeliveryCard
            activeDelivery={activeDelivery}
            onViewDelivery={() => router.push('/navigation')}
          />
        </View>

        <View style={{ height: 28 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.background,
  },
  scrollContent: {
    padding: 16,
    gap: 18,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
    paddingHorizontal: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  syncNote: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    paddingHorizontal: 2,
  },
});
