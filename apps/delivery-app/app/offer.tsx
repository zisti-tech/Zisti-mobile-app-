import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MOCK_NEW_OFFER, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';

const { width } = Dimensions.get('window');

export default function NewDeliveryOfferModal() {
  const router = useRouter();
  const { activeOffer, acceptOffer, declineOffer } = useDeliveryStore();
  const offer = activeOffer || MOCK_NEW_OFFER;

  const [secondsLeft, setSecondsLeft] = useState(20);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          declineOffer();
          router.back();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleAccept = () => {
    acceptOffer(offer);
    router.replace('/navigation');
  };

  const handleDecline = () => {
    declineOffer();
    router.back();
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.modalCard}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            <View style={styles.pulseDot} />
            <Text style={styles.badgeText}>INCOMING ORDER</Text>
          </View>
          <Text style={styles.timerBadge}>{secondsLeft}s</Text>
        </View>

        <Text style={styles.title}>New Delivery Offer</Text>

        {/* Payout Hero */}
        <View style={styles.payoutCard}>
          <Text style={styles.payoutValue}>{formatINR(offer.payout)}</Text>
          <Text style={styles.payoutBreakdown}>
            (₹{offer.basePay} base + ₹{offer.incentive} incentive)
          </Text>
        </View>

        {/* Route Details */}
        <View style={styles.routeContainer}>
          {/* Pickup */}
          <View style={styles.routePoint}>
            <View style={styles.pickupDot}>
              <Ionicons name="restaurant" size={12} color="#FFFFFF" />
            </View>
            <View style={styles.pointInfo}>
              <Text style={styles.pointType}>Pickup</Text>
              <Text style={styles.pointName}>{offer.pickupRestaurantName}</Text>
              <Text style={styles.pointDistance}>
                {offer.pickupArea} ({offer.pickupDistanceKm} km)
              </Text>
            </View>
          </View>

          {/* Dotted Line */}
          <View style={styles.dottedConnector} />

          {/* Drop */}
          <View style={styles.routePoint}>
            <View style={styles.dropDot}>
              <Ionicons name="location" size={12} color="#FFFFFF" />
            </View>
            <View style={styles.pointInfo}>
              <Text style={styles.pointType}>Drop</Text>
              <Text style={styles.pointName}>{offer.dropCustomerName}</Text>
              <Text style={styles.pointDistance}>
                {offer.dropArea} ({offer.dropDistanceKm} km)
              </Text>
            </View>
          </View>
        </View>

        {/* Total stats */}
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>Total Distance: {offer.totalDistanceKm} km</Text>
          <Text style={styles.dotSep}>•</Text>
          <Text style={styles.metaText}>Est. Time: {offer.estimatedDurationMins} mins</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.declineBtn}
            activeOpacity={0.8}
            onPress={handleDecline}
          >
            <Text style={styles.declineBtnText}>Decline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.acceptBtn}
            activeOpacity={0.9}
            onPress={handleAccept}
          >
            <Text style={styles.acceptBtnText}>
              Accept ({secondsLeft}s)
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginRight: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  timerBadge: {
    backgroundColor: '#FEE2E2',
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  payoutCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  payoutValue: {
    fontSize: 32,
    fontWeight: '900',
    color: '#15803D',
  },
  payoutBreakdown: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  routeContainer: {
    paddingHorizontal: 8,
    marginBottom: 14,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pickupDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#4B5563',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  dropDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  dottedConnector: {
    width: 2,
    height: 26,
    backgroundColor: '#D1D5DB',
    marginLeft: 11,
    marginVertical: 4,
  },
  pointInfo: {
    marginLeft: 12,
    flex: 1,
  },
  pointType: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  pointName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  pointDistance: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    marginBottom: 16,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dotSep: {
    marginHorizontal: 8,
    color: COLORS.textMuted,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  declineBtnText: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  acceptBtn: {
    flex: 1.5,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
