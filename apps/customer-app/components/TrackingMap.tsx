import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, Coordinates } from '@zisti/shared';
import { isValidGpsCoordinate } from '../services/realtimeTrackingService';

export interface TrackingMapProps {
  initialRegion: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  customerDeviceLocation?: Coordinates | null;
  restaurantCoords?: Coordinates | null;
  customerCoords?: Coordinates | null;
  riderLocation?: Coordinates | null;
  riderHeading?: number | null;
  isSimulated?: boolean;
  routeCoordinates: Coordinates[];
  restaurantName: string;
  deliveryAddressLine?: string;
  partnerName: string;
  recenterNonce?: number;
  onPressRecenter?: () => void;
}

export const TrackingMap: React.FC<TrackingMapProps> = ({
  initialRegion,
  customerDeviceLocation,
  restaurantCoords,
  customerCoords,
  riderLocation,
  riderHeading,
  isSimulated,
  routeCoordinates,
  restaurantName,
  deliveryAddressLine,
  partnerName,
  recenterNonce = 0,
  onPressRecenter,
}) => {
  const mapRef = useRef<MapView | null>(null);

  const hasCustomerDevice = Boolean(
    customerDeviceLocation &&
      isValidGpsCoordinate(customerDeviceLocation.latitude, customerDeviceLocation.longitude)
  );
  const hasRestaurant = Boolean(
    restaurantCoords && isValidGpsCoordinate(restaurantCoords.latitude, restaurantCoords.longitude)
  );
  const hasDestination = Boolean(
    customerCoords && isValidGpsCoordinate(customerCoords.latitude, customerCoords.longitude)
  );
  const hasRider = Boolean(
    riderLocation && isValidGpsCoordinate(riderLocation.latitude, riderLocation.longitude)
  );

  useEffect(() => {
    if (recenterNonce > 0 && hasCustomerDevice && customerDeviceLocation) {
      mapRef.current?.animateToRegion(
        {
          latitude: customerDeviceLocation.latitude,
          longitude: customerDeviceLocation.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        350
      );
    }
  }, [recenterNonce, hasCustomerDevice, customerDeviceLocation]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapFrame}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_DEFAULT}
          style={styles.map}
          initialRegion={initialRegion}
          showsUserLocation={false}
          showsCompass={false}
        >
          {hasCustomerDevice && customerDeviceLocation && (
            <Marker
              coordinate={customerDeviceLocation}
              title="Your Location"
              description="Current device GPS"
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.customerDevicePin}>
                <Ionicons name="locate" size={16} color="#FFFFFF" />
              </View>
            </Marker>
          )}

          {hasRestaurant && restaurantCoords && (
            <Marker
              coordinate={restaurantCoords}
              title={restaurantName}
              description="Pickup location"
            >
              <View style={styles.restaurantPin}>
                <Ionicons name="restaurant" size={14} color="#FFFFFF" />
              </View>
            </Marker>
          )}

          {hasDestination && customerCoords && (
            <Marker
              coordinate={customerCoords}
              title="Delivery Destination"
              description={deliveryAddressLine}
            >
              <View style={styles.customerPin}>
                <Ionicons name="home" size={14} color="#FFFFFF" />
              </View>
            </Marker>
          )}

          {hasRider && riderLocation && (
            <Marker
              coordinate={riderLocation}
              title={isSimulated ? `${partnerName} (Simulated DEV)` : partnerName}
              description={
                isSimulated ? 'Simulated development location' : 'Delivery partner live location'
              }
              anchor={{ x: 0.5, y: 0.5 }}
              rotation={typeof riderHeading === 'number' ? riderHeading : 0}
            >
              <View style={styles.riderPin}>
                <Ionicons name="bicycle" size={18} color="#FFFFFF" />
              </View>
            </Marker>
          )}

          {hasRider && routeCoordinates.length >= 2 && (
            <Polyline
              coordinates={routeCoordinates}
              strokeColor={COLORS.primary}
              strokeWidth={3.5}
              lineDashPattern={[0]}
            />
          )}
        </MapView>

        {hasCustomerDevice && onPressRecenter && (
          <TouchableOpacity
            style={styles.recenterBtn}
            onPress={onPressRecenter}
            accessibilityLabel="Recenter map on your location"
          >
            <Ionicons name="locate" size={16} color="#2563EB" />
            <Text style={styles.recenterText}>Recenter</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Map Marker Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
          <Text style={styles.legendLabel}>You</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#1F2937' }]} />
          <Text style={styles.legendLabel}>Restaurant</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.legendLabel}>Destination</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
          <Text style={styles.legendLabel}>Rider</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    height: '100%',
  },
  mapFrame: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  customerDevicePin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  restaurantPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  customerPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  riderPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  recenterBtn: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
    gap: 4,
  },
  recenterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F9FAFB',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
