import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, Coordinates } from '@zisti/shared';

export interface TrackingMapProps {
  initialRegion: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  restaurantCoords: Coordinates;
  customerCoords: Coordinates;
  riderLocation: Coordinates;
  routeCoordinates: Coordinates[];
  restaurantName: string;
  deliveryAddressLine?: string;
  partnerName: string;
}

export const TrackingMap: React.FC<TrackingMapProps> = ({
  riderLocation,
  restaurantName,
  deliveryAddressLine,
  partnerName,
}) => {
  return (
    <View style={styles.webMapBox}>
      <View style={styles.routeLine}>
        <View style={styles.stopCol}>
          <View style={[styles.pinCircle, { backgroundColor: '#1F2937' }]}>
            <Ionicons name="restaurant" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.stopLabel} numberOfLines={1}>
            {restaurantName}
          </Text>
        </View>

        <View style={styles.connector} />

        <View style={styles.stopCol}>
          <View style={[styles.pinCircle, { backgroundColor: COLORS.primary }]}>
            <Ionicons name="bicycle" size={18} color="#FFFFFF" />
          </View>
          <Text style={styles.stopLabel} numberOfLines={1}>
            {partnerName}
          </Text>
          <Text style={styles.coordsText}>
            {riderLocation.latitude.toFixed(4)}, {riderLocation.longitude.toFixed(4)}
          </Text>
        </View>

        <View style={styles.connector} />

        <View style={styles.stopCol}>
          <View style={[styles.pinCircle, { backgroundColor: COLORS.success }]}>
            <Ionicons name="home" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.stopLabel} numberOfLines={1}>
            {deliveryAddressLine || 'Delivery Address'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  webMapBox: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stopCol: {
    alignItems: 'center',
    width: 88,
  },
  pinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginBottom: 6,
  },
  stopLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  coordsText: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  connector: {
    flex: 1,
    height: 3,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    marginBottom: 22,
  },
});
