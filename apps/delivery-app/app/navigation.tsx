import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { COLORS } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';

const { width } = Dimensions.get('window');

export default function DeliveryNavigationScreen() {
  const router = useRouter();
  const { activeDelivery } = useDeliveryStore();

  const pickupCoords = { latitude: 12.9165, longitude: 77.6512 };
  const dropCoords = { latitude: 12.9121, longitude: 77.6446 };
  const riderCoords = { latitude: 12.9145, longitude: 77.6480 };

  const initialRegion = {
    latitude: 12.9143,
    longitude: 77.6479,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  };

  const routeCoordinates = [
    pickupCoords,
    { latitude: 12.9155, longitude: 77.6495 },
    riderCoords,
    { latitude: 12.9130, longitude: 77.6455 },
    dropCoords,
  ];

  const handleStartExternalNavigation = () => {
    const lat = dropCoords.latitude;
    const lng = dropCoords.longitude;
    const label = encodeURIComponent(activeDelivery?.pickupRestaurant || 'Delivery Drop');

    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
    }) || `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
      }
    });
  };

  const handleCallCustomer = () => {
    Linking.openURL(`tel:${activeDelivery?.customerPhone || '9876543210'}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={styles.headerTitle}>Order #{activeDelivery?.orderId || 'Z123456'}</Text>
          <Text style={styles.headerSub}>En Route to Delivery</Text>
        </View>
        <TouchableOpacity style={styles.callBtn} onPress={handleCallCustomer}>
          <Ionicons name="call" size={20} color={COLORS.success} />
        </TouchableOpacity>
      </View>

      {/* Map View */}
      <View style={styles.mapContainer}>
        <MapView
          provider={PROVIDER_DEFAULT}
          style={styles.map}
          initialRegion={initialRegion}
          showsCompass={true}
        >
          {/* Pickup Marker */}
          <Marker
            coordinate={pickupCoords}
            title={activeDelivery?.pickupRestaurant || 'Spice Villa'}
            description="Pickup Restaurant"
          >
            <View style={styles.pickupPin}>
              <Ionicons name="restaurant" size={14} color="#FFFFFF" />
            </View>
          </Marker>

          {/* Drop Marker */}
          <Marker
            coordinate={dropCoords}
            title={activeDelivery?.customerName || 'Rahul Sharma'}
            description="Customer Delivery Address"
          >
            <View style={styles.dropPin}>
              <Ionicons name="location" size={14} color="#FFFFFF" />
            </View>
          </Marker>

          {/* Rider Marker */}
          <Marker
            coordinate={riderCoords}
            title="Your Position"
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.riderPin}>
              <Ionicons name="bicycle" size={18} color="#FFFFFF" />
            </View>
          </Marker>

          <Polyline
            coordinates={routeCoordinates}
            strokeColor={COLORS.primary}
            strokeWidth={4}
          />
        </MapView>
      </View>

      {/* Bottom Direction & Action Sheet */}
      <View style={styles.sheetContainer}>
        {/* Navigation stats header */}
        <View style={styles.etaHeaderRow}>
          <View>
            <Text style={styles.etaBigText}>8 min (2.4 km)</Text>
            <Text style={styles.etaAddressText}>
              Pickup from {activeDelivery?.pickupRestaurant || 'Spice Villa'}, HSR Layout
            </Text>
          </View>
          <View style={styles.directionTurnBox}>
            <Ionicons name="arrow-up" size={22} color={COLORS.primary} />
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionBtnRow}>
          {/* Start GPS Navigation (Google Maps / Apple Maps) */}
          <TouchableOpacity
            style={styles.startNavBtn}
            activeOpacity={0.9}
            onPress={handleStartExternalNavigation}
          >
            <Ionicons name="navigate" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.startNavText}>Start Navigation</Text>
          </TouchableOpacity>

          {/* Arrived & Enter OTP */}
          <TouchableOpacity
            style={styles.reachedBtn}
            activeOpacity={0.9}
            onPress={() => router.push('/complete')}
          >
            <Ionicons name="key" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.reachedText}>Complete / OTP</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
    zIndex: 10,
  },
  backBtn: {
    padding: 4,
  },
  headerTitleCol: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '700',
    marginTop: 1,
  },
  callBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  pickupPin: {
    backgroundColor: '#4B5563',
    padding: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  dropPin: {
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
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  etaHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  etaBigText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  etaAddressText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  directionTurnBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  startNavBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  startNavText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  reachedBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  reachedText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
