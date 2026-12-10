import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Linking,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { COLORS } from '@zisti/shared';
import { OrderProgressTimeline } from '../../components/OrderProgressTimeline';
import { useOrderStore } from '../../store/orderStore';

const { width } = Dimensions.get('window');

export default function OrderTrackingScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();

  const {
    activeOrder,
    riderLocation,
    isSimulatingRoute,
    startRouteSimulation,
    stopRouteSimulation,
  } = useOrderStore();

  const order = activeOrder;
  const restaurantCoords = order?.restaurant.coordinates || {
    latitude: 12.9165,
    longitude: 77.6512,
  };
  const customerCoords = order?.deliveryAddress.coordinates || {
    latitude: 12.9121,
    longitude: 77.6446,
  };

  const initialRegion = {
    latitude: (restaurantCoords.latitude + customerCoords.latitude) / 2,
    longitude: (restaurantCoords.longitude + customerCoords.longitude) / 2,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  };

  const routeCoordinates = [
    restaurantCoords,
    { latitude: 12.9155, longitude: 77.6495 },
    riderLocation,
    { latitude: 12.9130, longitude: 77.6455 },
    customerCoords,
  ];

  const handleCallPartner = () => {
    Linking.openURL(`tel:${order?.deliveryPartner?.phone || '9876501234'}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.orderIdText}>Order #{orderId || order?.id || 'Z123456'}</Text>
          <Text style={styles.restaurantNameSub}>
            {order?.restaurant.name || 'Spice Villa'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => Alert.alert('Help', 'Contacting 24x7 Customer Support...')}
        >
          <Ionicons name="help-circle-outline" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Timeline Stepper Section */}
        <View style={styles.card}>
          <Text style={styles.statusHero}>
            {order?.status === 'OUT_FOR_DELIVERY'
              ? 'Arriving in 15 mins'
              : 'Order in Progress'}
          </Text>
          <OrderProgressTimeline
            currentStatus={order?.status || 'OUT_FOR_DELIVERY'}
            placedTime={order?.placedAt || '12:15 PM'}
            estimatedDeliveryTime={order?.estimatedDeliveryTime || 'Expected by 12:55 PM'}
          />
        </View>

        {/* Live Map Tracking View */}
        <View style={styles.mapCard}>
          <View style={styles.mapHeaderRow}>
            <View style={styles.liveBadgeRow}>
              <View style={styles.livePulseDot} />
              <Text style={styles.liveBadgeText}>LIVE TRACKING</Text>
            </View>

            <TouchableOpacity
              style={styles.simButton}
              onPress={isSimulatingRoute ? stopRouteSimulation : startRouteSimulation}
            >
              <Ionicons
                name={isSimulatingRoute ? 'pause' : 'play'}
                size={12}
                color="#FFFFFF"
                style={{ marginRight: 4 }}
              />
              <Text style={styles.simButtonText}>
                {isSimulatingRoute ? 'Pause Simulation' : 'Simulate Rider'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.mapContainer}>
            <MapView
              provider={PROVIDER_DEFAULT}
              style={styles.map}
              initialRegion={initialRegion}
              showsUserLocation={false}
              showsCompass={false}
            >
              {/* Restaurant Marker */}
              <Marker
                coordinate={restaurantCoords}
                title={order?.restaurant.name || 'Spice Villa'}
                description="Pickup location"
              >
                <View style={styles.restaurantPin}>
                  <Ionicons name="restaurant" size={14} color="#FFFFFF" />
                </View>
              </Marker>

              {/* Customer Marker */}
              <Marker
                coordinate={customerCoords}
                title="Delivery Address"
                description={order?.deliveryAddress.addressLine}
              >
                <View style={styles.customerPin}>
                  <Ionicons name="home" size={14} color="#FFFFFF" />
                </View>
              </Marker>

              {/* Rider Marker */}
              <Marker
                coordinate={riderLocation}
                title={order?.deliveryPartner?.name || 'Vikram Singh'}
                description="Delivery partner is on the way"
                anchor={{ x: 0.5, y: 0.5 }}
              >
                <View style={styles.riderPin}>
                  <Ionicons name="bicycle" size={18} color="#FFFFFF" />
                </View>
              </Marker>

              {/* Route Polyline */}
              <Polyline
                coordinates={routeCoordinates}
                strokeColor={COLORS.primary}
                strokeWidth={3.5}
                lineDashPattern={[0]}
              />
            </MapView>
          </View>
        </View>

        {/* OTP Sharing Banner */}
        <View style={styles.otpCard}>
          <View style={styles.otpLeft}>
            <Text style={styles.otpLabel}>Delivery Verification Code</Text>
            <Text style={styles.otpInstruction}>
              Share this OTP with your delivery partner at the doorstep
            </Text>
          </View>
          <View style={styles.otpBox}>
            <Text style={styles.otpDigits}>{order?.otp || '4821'}</Text>
          </View>
        </View>

        {/* Delivery Partner Profile Card */}
        {order?.deliveryPartner && (
          <View style={styles.partnerCard}>
            <View style={styles.partnerRow}>
              <View style={styles.partnerAvatarBox}>
                <Ionicons name="person" size={24} color={COLORS.primary} />
              </View>

              <View style={styles.partnerDetails}>
                <Text style={styles.partnerName}>
                  {order.deliveryPartner.name}
                </Text>
                <View style={styles.partnerRatingRow}>
                  <Ionicons name="star" size={12} color={COLORS.starGold} />
                  <Text style={styles.partnerRatingText}>
                    {order.deliveryPartner.rating} Rating
                  </Text>
                  <Text style={styles.dotSeparator}>•</Text>
                  <Text style={styles.vehicleText}>
                    {order.deliveryPartner.vehicleNumber}
                  </Text>
                </View>
              </View>

              <View style={styles.partnerActions}>
                <TouchableOpacity
                  style={styles.actionCircleBtn}
                  onPress={handleCallPartner}
                >
                  <Ionicons name="call" size={18} color={COLORS.success} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionCircleBtn, { marginLeft: 10 }]}
                  onPress={() => Alert.alert('Chat', 'Opening chat with delivery partner...')}
                >
                  <Ionicons name="chatbubble-ellipses" size={18} color={COLORS.primary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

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
  backBtn: {
    padding: 4,
  },
  headerCenter: {
    alignItems: 'center',
  },
  orderIdText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  restaurantNameSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statusHero: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  mapHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  liveBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.5,
  },
  simButton: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  simButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  mapContainer: {
    width: '100%',
    height: 220,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  restaurantPin: {
    backgroundColor: '#4B5563',
    padding: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  customerPin: {
    backgroundColor: COLORS.primary,
    padding: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  riderPin: {
    backgroundColor: COLORS.success,
    padding: 7,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  otpCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  otpLeft: {
    flex: 1,
    paddingRight: 12,
  },
  otpLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#15803D',
  },
  otpInstruction: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  otpBox: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.success,
  },
  otpDigits: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.success,
    letterSpacing: 3,
  },
  partnerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  partnerAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerDetails: {
    flex: 1,
    marginLeft: 12,
  },
  partnerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  partnerRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  partnerRatingText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 3,
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: COLORS.textMuted,
  },
  vehicleText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  partnerActions: {
    flexDirection: 'row',
  },
  actionCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
