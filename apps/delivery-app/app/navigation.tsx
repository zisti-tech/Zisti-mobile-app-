import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import type { Coordinates } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';
import { startBackgroundDeliveryTracking } from '../services/backgroundLocationService';
import { DeliveryProgress } from '../components/DeliveryProgress';
import {
  DELIVERY_THEME,
  getDeliveryStageSummary,
} from '../utils/deliveryUiHelpers';

function isValidCoord(c?: Coordinates | null): c is Coordinates {
  return Boolean(
    c &&
      Number.isFinite(c.latitude) &&
      Number.isFinite(c.longitude) &&
      (c.latitude !== 0 || c.longitude !== 0)
  );
}

export default function DeliveryNavigationScreen() {
  const router = useRouter();
  const {
    activeDelivery,
    advanceStageRemote,
    pickupOrderRemote,
    uploadLocation,
    gpsTrackingStatus,
    gpsError,
  } = useDeliveryStore();
  const mapRef = useRef<MapView | null>(null);

  const [partnerCoords, setPartnerCoords] = useState<Coordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    'LOADING' | 'ACTIVE' | 'PERMISSION_DENIED' | 'GPS_DISABLED' | 'UNAVAILABLE'
  >('LOADING');
  const [locationRetryNonce, setLocationRetryNonce] = useState(0);
  const [pickupModalVisible, setPickupModalVisible] = useState(false);
  const [pickupOtp, setPickupOtp] = useState('');
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [isPickingUp, setIsPickingUp] = useState(false);

  const activeOrderId = activeDelivery?.orderId ?? null;

  useEffect(() => {
    if (!activeOrderId) {
      setGpsStatus('LOADING');
      return;
    }

    let mounted = true;
    let watchSub: Location.LocationSubscription | null = null;
    setGpsStatus('LOADING');

    void (async () => {
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (!enabled) {
          if (mounted) setGpsStatus('GPS_DISABLED');
          return;
        }

        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (mounted) setGpsStatus('PERMISSION_DENIED');
          return;
        }

        void startBackgroundDeliveryTracking();

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (mounted && isValidCoord(current.coords)) {
          const initialCoords = {
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          };
          setPartnerCoords(initialCoords);
          setGpsStatus('ACTIVE');
          void uploadLocation(
            {
              ...initialCoords,
              accuracyMeters: current.coords.accuracy ?? undefined,
            },
            { force: true },
          );
        }

        watchSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 10_000,
            distanceInterval: 15,
          },
          (loc) => {
            if (mounted && isValidCoord(loc.coords)) {
              const nextCoords = {
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude,
              };
              setPartnerCoords(nextCoords);
              setGpsStatus('ACTIVE');
              void uploadLocation({
                ...nextCoords,
                accuracyMeters: loc.coords.accuracy ?? undefined,
              });
            }
          }
        );
      } catch {
        if (mounted) setGpsStatus('UNAVAILABLE');
      }
    })();

    return () => {
      mounted = false;
      watchSub?.remove();
    };
  }, [activeOrderId, locationRetryNonce, uploadLocation]);

  const handleRecenter = useCallback(() => {
    if (!partnerCoords) return;
    mapRef.current?.animateToRegion(
      {
        latitude: partnerCoords.latitude,
        longitude: partnerCoords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      },
      350
    );
  }, [partnerCoords]);

  if (!activeDelivery) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={DELIVERY_THEME.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>Active Delivery</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.unavailableBox}>
          <Ionicons name="navigate-outline" size={44} color={DELIVERY_THEME.textSecondary} />
          <Text style={styles.unavailableTitle}>No Active Delivery</Text>
          <Text style={styles.unavailableSub}>
            Accept a delivery request to view route navigation and progress.
          </Text>
          <TouchableOpacity style={styles.backHomeBtn} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.backHomeBtnText}>Back to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const stage = getDeliveryStageSummary(activeDelivery.status);
  const pickupCoords = isValidCoord(activeDelivery.pickupCoords)
    ? activeDelivery.pickupCoords
    : null;
  const dropCoords = isValidCoord(activeDelivery.dropCoords)
    ? activeDelivery.dropCoords
    : null;

  const destinationCoords =
    stage.destinationType === 'RESTAURANT'
      ? pickupCoords
      : dropCoords || pickupCoords;

  const mapAnchor = destinationCoords || partnerCoords;
  const initialRegion = mapAnchor
    ? {
        latitude: mapAnchor.latitude,
        longitude: mapAnchor.longitude,
        latitudeDelta: 0.016,
        longitudeDelta: 0.016,
      }
    : null;

  const handleOpenExternalMaps = () => {
    if (!destinationCoords) {
      Alert.alert(
        'Coordinates Unavailable',
        'Genuine order coordinates are required before opening external navigation.'
      );
      return;
    }
    const { latitude, longitude } = destinationCoords;
    const label = encodeURIComponent(
      stage.destinationType === 'RESTAURANT'
        ? activeDelivery.pickupRestaurant
        : activeDelivery.customerName
    );
    const url =
      Platform.select({
        ios: `maps:0,0?q=${label}@${latitude},${longitude}`,
        android: `geo:0,0?q=${latitude},${longitude}(${label})`,
      }) || `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

    Linking.canOpenURL(url).then((supported) => {
      if (supported) Linking.openURL(url);
      else Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`);
    });
  };

  const handlePrimaryAction = async () => {
    if (stage.primaryActionKind === 'VERIFY_OTP') {
      router.push('/complete');
      return;
    }
    if (stage.primaryActionKind === 'EXTERNAL_MAPS') {
      handleOpenExternalMaps();
      return;
    }
    const nextStage =
      activeDelivery.status === 'EN_ROUTE_PICKUP'
        ? 'AT_RESTAURANT'
        : activeDelivery.status === 'AT_RESTAURANT'
        ? 'PICKED_UP'
        : activeDelivery.status === 'PICKED_UP'
        ? 'EN_ROUTE_DROP'
        : 'ARRIVED';
    if (nextStage === 'PICKED_UP') {
      setPickupOtp('');
      setPickupError(null);
      setPickupModalVisible(true);
      return;
    }
    const res = await advanceStageRemote(nextStage);
    if (!res.ok) {
      Alert.alert(
        'Stage Update Unavailable',
        res.message || 'Updating delivery stage requires the live Zisti delivery backend.'
      );
    }
  };

  const handleConfirmPickup = async () => {
    if (isPickingUp) return;
    const cleaned = pickupOtp.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      setPickupError('Enter the 4-digit pickup OTP from the restaurant.');
      return;
    }
    setIsPickingUp(true);
    setPickupError(null);
    try {
      const res = await pickupOrderRemote(cleaned);
      if (!res.ok) {
        setPickupError(res.message || 'Pickup confirmation failed.');
        return;
      }
      setPickupModalVisible(false);
      setPickupOtp('');
    } finally {
      setIsPickingUp(false);
    }
  };

  const handleCallCustomer = () => {
    if (!activeDelivery.customerPhone) return;
    Linking.openURL(`tel:${activeDelivery.customerPhone}`);
  };

  const nextDestinationTitle =
    stage.destinationType === 'RESTAURANT'
      ? activeDelivery.pickupRestaurant
      : activeDelivery.customerName;
  const nextDestinationAddress =
    stage.destinationType === 'RESTAURANT'
      ? activeDelivery.pickupAddress
      : activeDelivery.dropAddress;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={DELIVERY_THEME.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleCol}>
          <Text style={styles.headerTitle}>Order #{activeDelivery.orderId}</Text>
          <Text style={styles.headerSub}>{stage.stageLabel}</Text>
        </View>
        {activeDelivery.customerPhone ? (
          <TouchableOpacity style={styles.callBtn} onPress={handleCallCustomer}>
            <Ionicons name="call" size={18} color={DELIVERY_THEME.success} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {/* Map Canvas */}
      <View style={styles.mapContainer}>
        {initialRegion ? (
          <MapView
            ref={mapRef}
            provider={PROVIDER_DEFAULT}
            style={styles.map}
            initialRegion={initialRegion}
            showsCompass
          >
            {partnerCoords && (
              <Marker coordinate={partnerCoords} title="Your Location">
                <View style={styles.partnerPin}>
                  <Ionicons name="bicycle" size={16} color="#FFFFFF" />
                </View>
              </Marker>
            )}

            {pickupCoords && (
              <Marker
                coordinate={pickupCoords}
                title={activeDelivery.pickupRestaurant}
                description="Pickup"
              >
                <View style={styles.pickupPin}>
                  <Ionicons name="restaurant" size={14} color="#FFFFFF" />
                </View>
              </Marker>
            )}

            {dropCoords && (
              <Marker
                coordinate={dropCoords}
                title={activeDelivery.customerName}
                description={activeDelivery.dropAddress}
              >
                <View style={styles.dropPin}>
                  <Ionicons name="location" size={14} color="#FFFFFF" />
                </View>
              </Marker>
            )}
          </MapView>
        ) : (
          <View style={styles.unavailableBox}>
            <Ionicons name="map-outline" size={44} color={DELIVERY_THEME.textSecondary} />
            <Text style={styles.unavailableTitle}>Map Coordinates Unavailable</Text>
            <Text style={styles.unavailableSub}>
              Genuine order coordinates or device GPS are required to display the map.
            </Text>
          </View>
        )}

        {partnerCoords && (
          <TouchableOpacity style={styles.recenterBtn} onPress={handleRecenter}>
            <Ionicons name="locate" size={18} color={DELIVERY_THEME.primary} />
          </TouchableOpacity>
        )}

        {gpsStatus === 'PERMISSION_DENIED' && (
          <TouchableOpacity
            style={styles.permissionBanner}
            onPress={() => void Linking.openSettings()}
          >
            <Ionicons name="warning-outline" size={16} color="#92400E" />
            <Text style={styles.permissionText}>
              Location permission denied. Tap to open Settings.
            </Text>
          </TouchableOpacity>
        )}

        {gpsStatus === 'GPS_DISABLED' && (
          <TouchableOpacity
            style={styles.permissionBanner}
            onPress={() => setLocationRetryNonce((n) => n + 1)}
          >
            <Ionicons name="location-outline" size={16} color="#92400E" />
            <Text style={styles.permissionText}>
              GPS is disabled. Turn on Location Services and tap to retry.
            </Text>
          </TouchableOpacity>
        )}

        {gpsStatus === 'UNAVAILABLE' && (
          <TouchableOpacity
            style={styles.permissionBanner}
            onPress={() => setLocationRetryNonce((n) => n + 1)}
          >
            <Ionicons name="alert-circle-outline" size={16} color="#92400E" />
            <Text style={styles.permissionText}>
              Location currently unavailable. Tap to retry.
            </Text>
          </TouchableOpacity>
        )}

        {gpsStatus === 'ACTIVE' &&
          (gpsTrackingStatus === 'OFFLINE_ERROR' || gpsTrackingStatus === 'SESSION_EXPIRED') && (
            <View style={styles.permissionBanner}>
              <Ionicons name="cloud-offline-outline" size={16} color="#92400E" />
              <Text style={styles.permissionText}>
                {gpsError ||
                  (gpsTrackingStatus === 'SESSION_EXPIRED'
                    ? 'Session expired. Please sign in again.'
                    : 'Offline: location sync paused and will retry automatically.')}
              </Text>
            </View>
          )}
      </View>

      {/* Floating Bottom Action Sheet */}
      <View style={styles.sheetContainer}>
        <DeliveryProgress activeStepIndex={stage.stepIndex} />

        <View style={styles.destBox}>
          <Text style={styles.destType}>
            {stage.destinationType === 'RESTAURANT' ? 'PICKUP FROM' : 'DELIVER TO'}
          </Text>
          <Text style={styles.destName}>{nextDestinationTitle}</Text>
          <Text style={styles.destAddress} numberOfLines={2}>
            {nextDestinationAddress}
          </Text>
        </View>

        <View style={styles.actionBtnRow}>
          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              stage.primaryActionKind === 'EXTERNAL_MAPS' &&
                !destinationCoords && { opacity: 0.5 },
            ]}
            disabled={stage.primaryActionKind === 'EXTERNAL_MAPS' && !destinationCoords}
            activeOpacity={0.9}
            onPress={handlePrimaryAction}
          >
            <Ionicons
              name={
                stage.primaryActionKind === 'VERIFY_OTP' ? 'key' : 'navigate'
              }
              size={18}
              color="#FFFFFF"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.primaryActionText}>{stage.primaryActionLabel}</Text>
          </TouchableOpacity>

          {stage.primaryActionKind !== 'VERIFY_OTP' && (
            <TouchableOpacity
              style={styles.otpSecondaryBtn}
              activeOpacity={0.9}
              onPress={() => router.push('/complete')}
            >
              <Ionicons name="key-outline" size={18} color={DELIVERY_THEME.textPrimary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Modal
        visible={pickupModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isPickingUp) setPickupModalVisible(false);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              padding: 20,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: DELIVERY_THEME.textPrimary }}>
              Confirm Restaurant Pickup
            </Text>
            <Text style={{ fontSize: 13, color: DELIVERY_THEME.textSecondary }}>
              Enter the 4-digit pickup OTP provided by {activeDelivery.pickupRestaurant}.
            </Text>
            <TextInput
              value={pickupOtp}
              onChangeText={(t) => {
                setPickupError(null);
                setPickupOtp(t.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="4-digit pickup OTP"
              keyboardType="number-pad"
              maxLength={4}
              style={{
                borderWidth: 1.5,
                borderColor: DELIVERY_THEME.border,
                borderRadius: 10,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 18,
                fontWeight: '800',
                letterSpacing: 6,
                textAlign: 'center',
                color: DELIVERY_THEME.textPrimary,
              }}
            />
            {pickupError ? (
              <Text style={{ fontSize: 12.5, color: '#DC2626', fontWeight: '600' }}>
                {pickupError}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                disabled={isPickingUp}
                onPress={() => setPickupModalVisible(false)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: DELIVERY_THEME.border,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontWeight: '700', color: DELIVERY_THEME.textSecondary }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={isPickingUp}
                onPress={() => void handleConfirmPickup()}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  backgroundColor: DELIVERY_THEME.primary,
                  alignItems: 'center',
                  opacity: isPickingUp ? 0.7 : 1,
                }}
              >
                {isPickingUp ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontWeight: '800', color: '#FFFFFF' }}>Confirm Pickup</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
    backgroundColor: DELIVERY_THEME.card,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 1,
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapContainer: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.background,
    position: 'relative',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  partnerPin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pickupPin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: DELIVERY_THEME.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  dropPin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: DELIVERY_THEME.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  recenterBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
  },
  permissionBanner: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  permissionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  unavailableBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  unavailableTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
    marginTop: 12,
  },
  unavailableSub: {
    fontSize: 13,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  backHomeBtn: {
    marginTop: 16,
    backgroundColor: DELIVERY_THEME.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backHomeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  sheetContainer: {
    backgroundColor: DELIVERY_THEME.card,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: DELIVERY_THEME.border,
    gap: 12,
  },
  destBox: {
    backgroundColor: DELIVERY_THEME.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 2,
  },
  destType: {
    fontSize: 10,
    fontWeight: '800',
    color: DELIVERY_THEME.textSecondary,
    letterSpacing: 0.6,
  },
  destName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  destAddress: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 18,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DELIVERY_THEME.primary,
    minHeight: 50,
    borderRadius: 14,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  otpSecondaryBtn: {
    width: 50,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: DELIVERY_THEME.border,
    backgroundColor: DELIVERY_THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
