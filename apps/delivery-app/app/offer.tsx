import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';
import { usePartnerAuthStore } from '../store/partnerAuthStore';
import { getDeliveryDispatchApiBaseUrl } from '../services/deliveryDispatchService';
import { canPartnerGoOnDuty } from '../utils/partnerAuthValidation';
import { DELIVERY_THEME, isOfferExpired } from '../utils/deliveryUiHelpers';

export default function NewDeliveryOfferModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ offerId?: string }>();
  const {
    activeOffer,
    acceptOffer,
    declineOffer,
    acceptOfferRemote,
    declineOfferRemote,
    fetchOfferById,
  } = useDeliveryStore();
  const { partner } = usePartnerAuthStore();

  useEffect(() => {
    if (params.offerId && getDeliveryDispatchApiBaseUrl()) {
      void fetchOfferById(String(params.offerId));
    }
  }, [params.offerId, fetchOfferById]);

  const offer = activeOffer;
  const hasRealExpiry = Boolean(
    offer && typeof offer.expiresInSeconds === 'number' && offer.expiresInSeconds > 0
  );

  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    hasRealExpiry && offer ? offer.expiresInSeconds : null
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const entranceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) {
          entranceAnim.setValue(1);
          return;
        }
        Animated.spring(entranceAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 65,
          friction: 10,
        }).start();
      })
      .catch(() => entranceAnim.setValue(1));
  }, [entranceAnim]);

  useEffect(() => {
    if (!offer || !hasRealExpiry) return;
    setSecondsLeft(offer.expiresInSeconds);

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [offer?.orderId, hasRealExpiry]);

  if (!offer) {
    return (
      <SafeAreaView style={styles.backdrop} edges={['top', 'bottom']}>
        <View style={styles.modalCard}>
          <Text style={styles.title}>No Active Delivery Request</Text>
          <Text style={styles.emptySub}>
            Incoming delivery opportunities will appear here when assigned by the dispatch backend.
          </Text>
          <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
            <Text style={styles.closeBtnText}>Close</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const expired = isOfferExpired(secondsLeft);

  const handleAccept = async () => {
    if (isProcessing || expired) return;
    if (!canPartnerGoOnDuty(partner?.accountStatus)) {
      const msg = 'Only approved delivery partners can accept delivery requests.';
      setActionError(msg);
      Alert.alert('Approval Required', msg);
      return;
    }

    setIsProcessing(true);
    setActionError(null);
    try {
      if (getDeliveryDispatchApiBaseUrl()) {
        const res = await acceptOfferRemote(offer.id);
        if (!res.ok) {
          setActionError(res.message || 'Unable to accept delivery offer.');
          return;
        }
      } else {
        setActionError('Delivery dispatch backend is not configured yet.');
        return;
      }
      router.replace('/navigation');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDecline = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      if (getDeliveryDispatchApiBaseUrl()) {
        const res = await declineOfferRemote(offer.id);
        if (!res.ok) {
          setActionError(res.message || 'Unable to decline delivery offer.');
          return;
        }
      } else {
        declineOffer();
      }
      router.back();
    } finally {
      setIsProcessing(false);
    }
  };

  const cardTranslateY = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });

  return (
    <SafeAreaView style={styles.backdrop} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollCenter}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.modalCard,
            { opacity: entranceAnim, transform: [{ translateY: cardTranslateY }] },
          ]}
        >
          {/* A. Header */}
          <View style={styles.headerRow}>
            <View style={styles.badgeRow}>
              <View style={styles.pulseDot} />
              <Text style={styles.badgeText}>NEW DELIVERY REQUEST</Text>
            </View>
            {secondsLeft !== null ? (
              <View style={[styles.timerPill, expired && styles.timerPillExpired]}>
                <Text style={[styles.timerText, expired && styles.timerTextExpired]}>
                  {expired ? 'Expired' : `${secondsLeft}s`}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>Delivery Opportunity</Text>
          <Text style={styles.subtitle}>
            Review pickup, drop-off, and trip payout before accepting.
          </Text>

          {/* B. Earnings & Metrics */}
          <View style={styles.payoutCard}>
            <Text style={styles.payoutLabel}>Estimated Earnings</Text>
            <Text style={styles.payoutValue}>{formatINR(offer.payout)}</Text>
            {offer.incentive > 0 ? (
              <Text style={styles.payoutBreakdown}>
                Includes {formatINR(offer.basePay)} base + {formatINR(offer.incentive)} incentive
              </Text>
            ) : (
              <Text style={styles.payoutBreakdown}>Base trip payout</Text>
            )}
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Ionicons name="navigate-outline" size={16} color={DELIVERY_THEME.primary} />
              <Text style={styles.metricVal}>{offer.totalDistanceKm} km</Text>
              <Text style={styles.metricLabel}>Est. Distance</Text>
            </View>
            <View style={styles.metricBox}>
              <Ionicons name="time-outline" size={16} color={DELIVERY_THEME.primary} />
              <Text style={styles.metricVal}>{offer.estimatedDurationMins} mins</Text>
              <Text style={styles.metricLabel}>Est. Duration</Text>
            </View>
          </View>

          {/* C. Route Location Summary (no fabricated map coordinates) */}
          <View style={styles.routeCard}>
            <View style={styles.routePoint}>
              <View style={styles.pickupDot}>
                <Ionicons name="restaurant" size={12} color="#FFFFFF" />
              </View>
              <View style={styles.pointInfo}>
                <Text style={styles.pointType}>PICKUP</Text>
                <Text style={styles.pointName}>{offer.pickupRestaurantName}</Text>
                <Text style={styles.pointMeta}>
                  {offer.pickupArea} ({offer.pickupDistanceKm} km away)
                </Text>
              </View>
            </View>

            <View style={styles.connector} />

            <View style={styles.routePoint}>
              <View style={styles.dropDot}>
                <Ionicons name="location" size={12} color="#FFFFFF" />
              </View>
              <View style={styles.pointInfo}>
                <Text style={styles.pointType}>DROP-OFF</Text>
                <Text style={styles.pointName}>{offer.dropCustomerName}</Text>
                <Text style={styles.pointMeta}>
                  {offer.dropArea} ({offer.dropDistanceKm} km trip)
                </Text>
              </View>
            </View>
          </View>

          {actionError ? (
            <Text style={styles.errorText}>{actionError}</Text>
          ) : null}

          {expired ? (
            <View style={styles.expiredBanner}>
              <Text style={styles.expiredBannerText}>
                This delivery offer has expired and can no longer be accepted.
              </Text>
            </View>
          ) : null}

          {/* D. Actions */}
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.declineBtn, isProcessing && { opacity: 0.6 }]}
              activeOpacity={0.8}
              disabled={isProcessing}
              onPress={handleDecline}
            >
              <Text style={styles.declineBtnText}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.acceptBtn,
                (isProcessing || expired) && styles.acceptBtnDisabled,
              ]}
              activeOpacity={0.9}
              disabled={isProcessing || expired}
              onPress={handleAccept}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.acceptBtnText}>
                  {expired ? 'Offer Expired' : 'Accept Delivery'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.68)',
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: DELIVERY_THEME.primary,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
    letterSpacing: 0.6,
  },
  timerPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  timerPillExpired: {
    backgroundColor: '#F3F4F6',
  },
  timerText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  timerTextExpired: {
    color: DELIVERY_THEME.textSecondary,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: DELIVERY_THEME.textSecondary,
    marginTop: -8,
  },
  emptySub: {
    fontSize: 13.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 19,
  },
  closeBtn: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
  },
  payoutCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  payoutLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803D',
  },
  payoutValue: {
    fontSize: 28,
    fontWeight: '900',
    color: DELIVERY_THEME.success,
    marginTop: 2,
  },
  payoutBreakdown: {
    fontSize: 12,
    color: '#166534',
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.background,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 3,
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  metricLabel: {
    fontSize: 11,
    color: DELIVERY_THEME.textSecondary,
    fontWeight: '600',
  },
  routeCard: {
    backgroundColor: DELIVERY_THEME.background,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  pickupDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: DELIVERY_THEME.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  dropDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: DELIVERY_THEME.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pointInfo: { flex: 1 },
  pointType: {
    fontSize: 10,
    fontWeight: '800',
    color: DELIVERY_THEME.textSecondary,
    letterSpacing: 0.6,
  },
  pointName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
    marginTop: 1,
  },
  pointMeta: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  connector: {
    width: 2,
    height: 16,
    backgroundColor: '#D1D5DB',
    marginLeft: 11,
    marginVertical: 4,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: DELIVERY_THEME.error,
    textAlign: 'center',
  },
  expiredBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  expiredBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
    textAlign: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  declineBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
  },
  acceptBtn: {
    flex: 1.5,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: DELIVERY_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnDisabled: {
    backgroundColor: '#9CA3AF',
  },
  acceptBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
