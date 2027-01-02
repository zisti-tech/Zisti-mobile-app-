import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  CartItem,
  MOCK_RESTAURANTS,
  Order,
  SelectedCustomisation,
  formatINR,
  getCartItemUnitPrice,
} from '@zisti/shared';
import { OrderProgressTimeline } from '../../components/OrderProgressTimeline';
import { TrackingMap } from '../../components/TrackingMap';
import { VegBadge } from '../../components/VegBadge';
import { useOrderStore } from '../../store/orderStore';
import { useAuthStore } from '../../store/authStore';
import { useRewardsStore } from '../../store/rewardsStore';
import { useCartStore } from '../../store/cartStore';
import { resolveDishImageSource } from '../../utils/dishImages';
import {
  CustomerDeviceLocationState,
  computeMapRegionForMarkers,
  createInitialCustomerLocationState,
  startCustomerForegroundLocation,
} from '../../utils/customerLocation';
import { isValidGpsCoordinate } from '../../services/realtimeTrackingService';
import { subscribeToCustomerOrderEvents } from '../../services/orderSocketService';
import { reviewService, type CustomerReview } from '../../services/reviewService';
import { getCustomerApiUrl } from '../../utils/apiConfig';
import {
  getDeliveryOtpVisibility,
  getOrderCancellationEligibility,
  getOrderStatusHeroText,
  hasGenuineLiveLocation,
  isFailureTerminalStatus,
  isTerminalOrderStatus,
} from '../../utils/orderTracking';

export default function OrderTrackingScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();

  const {
    activeOrder,
    ordersById,
    liveLocation,
    realtimeError,
    isSimulatingRoute,
    isLoadingOrder,
    isCancellingOrder,
    orderError,
    orderSocketState,
    loadOrder,
    subscribeToLiveLocation,
    applyOrderStatusUpdate,
    applyRiderAssigned,
    applyRiderLocationUpdate,
    refreshLiveLocationFreshness,
    setOrderSocketState,
    startRouteSimulation,
    stopRouteSimulation,
    updateOrderStatus,
    requestCancelOrder,
  } = useOrderStore();
  const { user, isAuthenticated } = useAuthStore();
  const qualifyOrder = useRewardsStore((s) => s.qualifyOrder);
  const addItemToCart = useCartStore((s) => s.addItem);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [customerLocationState, setCustomerLocationState] = useState<CustomerDeviceLocationState>(
    createInitialCustomerLocationState
  );
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [locationRetryNonce, setLocationRetryNonce] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<CustomerReview | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const targetOrderId = Array.isArray(orderId) ? orderId[0] : orderId;
  const order: Order | null =
    (targetOrderId ? ordersById[targetOrderId] : undefined) ||
    (activeOrder && (!targetOrderId || activeOrder.id === targetOrderId) ? activeOrder : null);

  useEffect(() => {
    if (targetOrderId) {
      void loadOrder(targetOrderId);
    }
  }, [targetOrderId, loadOrder]);

  const prevSocketStateRef = useRef<string | null>(null);

  useEffect(() => {
    if (!getCustomerApiUrl() || !isAuthenticated || user?.isGuest || !user?.id) {
      return;
    }
    const sub = subscribeToCustomerOrderEvents(user.id, {
      onConnectionChange: (state) => {
        const prev = prevSocketStateRef.current;
        prevSocketStateRef.current = state;
        setOrderSocketState(state);
        if (
          state === 'CONNECTED' &&
          (prev === 'DISCONNECTED' || prev === 'ERROR') &&
          targetOrderId
        ) {
          void loadOrder(targetOrderId);
        }
      },
      onOrderStatusUpdated: (payload) => {
        applyOrderStatusUpdate(payload.orderId, payload.status);
        if (targetOrderId && payload.orderId === targetOrderId) {
          void loadOrder(targetOrderId);
        }
      },
      onRiderAssigned: (payload) => {
        applyRiderAssigned(payload);
        if (targetOrderId && payload.orderId === targetOrderId) {
          void loadOrder(targetOrderId);
        }
      },
      onRiderLocationUpdate: (payload) => {
        if (!targetOrderId || payload.orderId === targetOrderId) {
          applyRiderLocationUpdate(payload);
        }
      },
    });
    return () => {
      prevSocketStateRef.current = null;
      sub.unsubscribe();
    };
  }, [
    isAuthenticated,
    user?.isGuest,
    user?.id,
    targetOrderId,
    setOrderSocketState,
    applyOrderStatusUpdate,
    applyRiderAssigned,
    applyRiderLocationUpdate,
    loadOrder,
  ]);

  useEffect(() => {
    if (
      !getCustomerApiUrl() ||
      !isAuthenticated ||
      user?.isGuest ||
      !targetOrderId ||
      !order ||
      isTerminalOrderStatus(order.status) ||
      orderSocketState === 'CONNECTED'
    ) {
      return;
    }
    const fallbackTimer = setInterval(() => {
      void loadOrder(targetOrderId);
    }, 20_000);
    return () => clearInterval(fallbackTimer);
  }, [
    isAuthenticated,
    user?.isGuest,
    targetOrderId,
    order?.status,
    orderSocketState,
    loadOrder,
  ]);

  useEffect(() => {
    // Only fall back to the generic adapter when no cloud Socket.IO backend is configured
    if (getCustomerApiUrl()) {
      return;
    }
    if (!order || (order.status !== 'PICKED_UP' && order.status !== 'OUT_FOR_DELIVERY')) {
      return;
    }
    const subscription = subscribeToLiveLocation(order.id);
    return () => {
      subscription.unsubscribe();
    };
  }, [order?.id, order?.status, subscribeToLiveLocation]);

  useEffect(() => {
    if (!liveLocation || !order || isTerminalOrderStatus(order.status)) {
      return;
    }
    const freshnessTimer = setInterval(() => {
      refreshLiveLocationFreshness();
    }, 15_000);
    return () => clearInterval(freshnessTimer);
  }, [liveLocation, order?.status, refreshLiveLocationFreshness]);

  useEffect(() => {
    if (!order || isTerminalOrderStatus(order.status)) {
      return;
    }
    let mounted = true;
    let cleanup: (() => void) | null = null;

    void startCustomerForegroundLocation(Location, (nextState) => {
      if (mounted) setCustomerLocationState(nextState);
    }).then((handle) => {
      if (mounted) {
        cleanup = handle.remove;
      } else {
        handle.remove();
      }
    });

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, [order?.id, order?.status, locationRetryNonce]);

  const handleRecenterCustomer = useCallback(() => {
    setRecenterNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!order || isTerminalOrderStatus(order.status)) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [order?.status, pulseAnim]);

  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';

  const handleMarkDeliveredDev = () => {
    if (!__DEV__ || !order) return;
    updateOrderStatus('DELIVERED');
    stopRouteSimulation();

    const orderTotal = order.pricing?.grandTotal ?? 0;
    const res = qualifyOrder({
      customerId,
      orderId: order.id,
      orderAmount: orderTotal,
      orderStatus: 'DELIVERED',
    });

    if (res.qualified) {
      Alert.alert(
        res.cardReadyToScratch ? 'Scratch Card Unlocked!' : 'Scratch & Win Updated!',
        res.cardReadyToScratch
          ? '4/4 orders completed! Open Scratch & Win to scratch your reward card.'
          : `Order #${order.id} (₹${orderTotal}) unlocked puzzle piece ${res.pieceUnlocked}/4!`,
        [
          { text: 'Open Scratch & Win', onPress: () => router.push('/rewards') },
          { text: 'OK', style: 'cancel' },
        ]
      );
    } else if (res.duplicate) {
      Alert.alert('Order Delivered', 'Order marked as Delivered.');
    } else {
      Alert.alert(
        'Order Delivered',
        `Order marked Delivered. Note: ₹${orderTotal} is below the ₹200 minimum for Scratch & Win.`
      );
    }
  };

  const handleCallPhone = (phone: string | undefined, label: string) => {
    if (!phone || !phone.trim()) {
      Alert.alert('Unavailable', `${label} phone number is not available.`);
      return;
    }
    Linking.openURL(`tel:${phone.trim()}`);
  };

  const handleCancelOrder = () => {
    if (!order || isCancellingOrder) return;
    const eligibility = getOrderCancellationEligibility(order);
    if (!eligibility.allowed) {
      Alert.alert('Cannot Cancel Order', eligibility.reason || 'Cancellation is unavailable.');
      return;
    }

    Alert.alert(
      'Cancel Order?',
      `Are you sure you want to cancel order #${order.id}?`,
      [
        { text: 'Keep Order', style: 'cancel' },
        {
          text: 'Yes, Cancel Order',
          style: 'destructive',
          onPress: async () => {
            const res = await requestCancelOrder(order.id, 'Cancelled by customer');
            if (res.ok) {
              Alert.alert('Order Cancelled', 'Your order has been cancelled.');
            } else {
              Alert.alert('Cancellation Failed', res.message || 'Unable to cancel this order.');
            }
          },
        },
      ]
    );
  };

  const handleReorder = () => {
    if (!order) return;
    const matchedRestaurant = __DEV__
      ? MOCK_RESTAURANTS.find((r) => r.id === order.restaurant.id)
      : undefined;

    if (matchedRestaurant && order.items.length > 0) {
      order.items.forEach((item: CartItem) => {
        addItemToCart(item.menuItem, matchedRestaurant, {
          quantity: item.quantity,
          selectedCustomisations: item.selectedCustomisations,
        });
      });
      router.push('/cart');
      return;
    }

    router.push(`/restaurant/${order.restaurant.id}`);
  };

  if (isLoadingOrder && !order) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.orderIdText}>
              {targetOrderId ? `Order #${targetOrderId}` : 'Order Tracking'}
            </Text>
          </View>
          <View style={{ width: 28 }} />
        </View>
        <View style={styles.centerStateBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerStateTitle}>Loading order details...</Text>
          <Text style={styles.centerStateSub}>Fetching latest status from Zisti</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.orderIdText}>
              {targetOrderId ? `Order #${targetOrderId}` : 'Order Tracking'}
            </Text>
          </View>
          <View style={{ width: 28 }} />
        </View>
        <View style={styles.centerStateBox}>
          <View style={styles.emptyIconCircle}>
            <Ionicons
              name={orderError ? 'cloud-offline-outline' : 'receipt-outline'}
              size={36}
              color={COLORS.primary}
            />
          </View>
          <Text style={styles.centerStateTitle}>
            {orderError ? 'Unable to Load Order' : 'No Active Order Found'}
          </Text>
          <Text style={styles.centerStateSub}>
            {orderError ||
              'We could not find tracking details for this order. Place a new order or check My Orders.'}
          </Text>
          <View style={styles.centerActionsRow}>
            {targetOrderId ? (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => void loadOrder(targetOrderId)}
              >
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.homeBtn}
              onPress={() => router.replace('/(tabs)')}
            >
              <Text style={styles.homeBtnText}>Browse Restaurants</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const hero = getOrderStatusHeroText(order);
  const otpVisibility =
    isAuthenticated && !user?.isGuest
      ? getDeliveryOtpVisibility(order)
      : ({
          visible: false,
          state: 'UNAVAILABLE',
          message: 'Sign in to view your delivery verification OTP.',
        } as const);
  const cancelEligibility = getOrderCancellationEligibility(order);
  const showLiveMap = hasGenuineLiveLocation(order, liveLocation);
  const activeRiderCoords = showLiveMap && liveLocation
    ? { latitude: liveLocation.latitude, longitude: liveLocation.longitude }
    : null;
  const isTerminal = isTerminalOrderStatus(order.status);
  const isSimulatedLocation = Boolean(__DEV__ && liveLocation?.isSimulated);
  const isStaleLocation = liveLocation?.availability === 'STALE';
  const canSimulateInDev =
    __DEV__ &&
    !isTerminal &&
    (order.status === 'PICKED_UP' || order.status === 'OUT_FOR_DELIVERY');

  const customerDeviceCoords = customerLocationState.coords;
  const restaurantCoords = isValidGpsCoordinate(
    order.restaurant.coordinates?.latitude,
    order.restaurant.coordinates?.longitude
  )
    ? order.restaurant.coordinates
    : null;
  const destinationCoords = isValidGpsCoordinate(
    order.deliveryAddress.coordinates?.latitude,
    order.deliveryAddress.coordinates?.longitude
  )
    ? order.deliveryAddress.coordinates
    : null;

  const initialRegion = computeMapRegionForMarkers([
    customerDeviceCoords,
    restaurantCoords,
    destinationCoords,
    activeRiderCoords,
  ]);

  const routeCoordinates =
    showLiveMap && activeRiderCoords
      ? [
          ...(restaurantCoords ? [restaurantCoords] : []),
          activeRiderCoords,
          ...(destinationCoords ? [destinationCoords] : []),
        ]
      : [];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.orderIdText}>Order #{order.id}</Text>
          <Text style={styles.restaurantNameSub}>{order.restaurant.name}</Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            Alert.alert(
              'Order Support',
              `Need help with Order #${order.id}? Support is available 24x7.`
            )
          }
          style={styles.backBtn}
        >
          <Ionicons name="help-circle-outline" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Status Hero & Timeline */}
        <View style={styles.card}>
          <View style={styles.heroRow}>
            <Animated.View
              style={[
                styles.heroDot,
                hero.tone === 'success'
                  ? { backgroundColor: COLORS.success }
                  : hero.tone === 'danger'
                  ? { backgroundColor: '#DC2626' }
                  : { backgroundColor: COLORS.primary, opacity: pulseAnim },
              ]}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.statusHero,
                  hero.tone === 'danger' && { color: '#B91C1C' },
                  hero.tone === 'success' && { color: COLORS.success },
                ]}
              >
                {hero.headline}
              </Text>
              <Text style={styles.statusSub}>{hero.subtext}</Text>
            </View>
          </View>

          <OrderProgressTimeline
            currentStatus={order.status}
            placedTime={order.placedAt}
            estimatedDeliveryTime={order.estimatedDeliveryTime}
            statusTimestamps={order.statusTimestamps}
            cancellationReason={order.cancellationReason}
          />

          {__DEV__ && !isTerminal && (
            <TouchableOpacity style={styles.deliverTestBtn} onPress={handleMarkDeliveredDev}>
              <Ionicons
                name="checkmark-done-circle"
                size={16}
                color="#FFFFFF"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.deliverTestBtnText}>
                [DEV] Complete Delivery & Earn Scratch Progress
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Live Map or Honest Unavailable State */}
        {!isTerminal && (
          <View style={styles.mapCard}>
            <View style={styles.mapHeaderRow}>
              <View style={styles.liveBadgeRow}>
                <View
                  style={[
                    styles.livePulseDot,
                    !showLiveMap && { backgroundColor: COLORS.textMuted },
                    isSimulatedLocation && { backgroundColor: '#2563EB' },
                    isStaleLocation && { backgroundColor: '#D97706' },
                  ]}
                />
                <Text
                  style={[
                    styles.liveBadgeText,
                    !showLiveMap && { color: COLORS.textMuted },
                    isSimulatedLocation && { color: '#2563EB' },
                    isStaleLocation && { color: '#D97706' },
                  ]}
                >
                  {isSimulatedLocation
                    ? 'SIMULATED (DEV)'
                    : isStaleLocation
                    ? 'STALE LOCATION'
                    : showLiveMap
                    ? 'LIVE GPS'
                    : 'TRACKING STATUS'}
                </Text>
              </View>

              {canSimulateInDev && (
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
              )}
            </View>

            {initialRegion ? (
              <View style={styles.mapContainer}>
                <TrackingMap
                  initialRegion={initialRegion}
                  customerDeviceLocation={customerDeviceCoords}
                  restaurantCoords={restaurantCoords}
                  customerCoords={destinationCoords}
                  riderLocation={activeRiderCoords}
                  riderHeading={liveLocation?.heading}
                  isSimulated={isSimulatedLocation}
                  routeCoordinates={routeCoordinates}
                  restaurantName={order.restaurant.name}
                  deliveryAddressLine={order.deliveryAddress.addressLine}
                  partnerName={order.deliveryPartner?.name || 'Delivery Partner'}
                  recenterNonce={recenterNonce}
                  onPressRecenter={handleRecenterCustomer}
                />
              </View>
            ) : null}

            {showLiveMap && (isStaleLocation || orderSocketState !== 'CONNECTED') && (
              <View style={styles.gpsNoticeRow}>
                <Ionicons name="time-outline" size={16} color="#B45309" />
                <Text style={styles.gpsNoticeText}>
                  {orderSocketState !== 'CONNECTED'
                    ? 'Live connection offline — showing last known rider location.'
                    : 'Showing last known rider location while waiting for a fresh GPS update.'}
                </Text>
              </View>
            )}

            {!showLiveMap && (
              <View style={styles.mapUnavailableBox}>
                <Ionicons name="navigate-circle-outline" size={22} color={COLORS.textMuted} />
                <Text style={styles.mapUnavailableText}>
                  {realtimeError && realtimeError.code !== 'NOT_CONFIGURED'
                    ? realtimeError.message
                    : 'Live rider location will appear once your delivery partner shares GPS.'}
                </Text>
              </View>
            )}

            {(customerLocationState.permissionState === 'DENIED' ||
              customerLocationState.permissionState === 'UNAVAILABLE' ||
              customerLocationState.permissionState === 'ERROR') && (
              <View style={styles.gpsNoticeRow}>
                <Ionicons name="location-outline" size={16} color="#B45309" />
                <Text style={styles.gpsNoticeText}>
                  {customerLocationState.errorMessage || 'Device GPS is unavailable.'}
                </Text>
                {customerLocationState.permissionState === 'DENIED' ? (
                  <TouchableOpacity
                    onPress={() => void Linking.openSettings()}
                    style={styles.gpsActionBtn}
                  >
                    <Text style={styles.gpsActionText}>Settings</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => setLocationRetryNonce((n) => n + 1)}
                    style={styles.gpsActionBtn}
                  >
                    <Text style={styles.gpsActionText}>Retry</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        {/* Delivery Verification OTP */}
        {otpVisibility.visible ? (
          <View style={styles.otpCard}>
            <View style={styles.otpLeft}>
              <Text style={styles.otpLabel}>Delivery Verification OTP</Text>
              <Text style={styles.otpInstruction}>
                Share this code with your delivery partner at the doorstep
              </Text>
            </View>
            <View style={styles.otpBox}>
              <Text style={styles.otpDigits}>{otpVisibility.otp}</Text>
            </View>
          </View>
        ) : otpVisibility.state !== 'TERMINAL' && otpVisibility.message ? (
          <View style={styles.otpNoticeCard}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.otpNoticeText}>{otpVisibility.message}</Text>
          </View>
        ) : null}

        {/* Delivery Address & Partner Info */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Delivery Information</Text>
          <View style={styles.infoRow}>
            <Ionicons name="location" size={18} color={COLORS.primary} style={styles.infoIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>
                {order.deliveryAddress.label || 'Delivery Address'}
              </Text>
              <Text style={styles.infoValue}>
                {order.deliveryAddress.addressLine}, {order.deliveryAddress.city} -{' '}
                {order.deliveryAddress.pincode}
              </Text>
            </View>
          </View>

          {order.estimatedDeliveryTime ? (
            <View style={[styles.infoRow, { marginTop: 12 }]}>
              <Ionicons name="time-outline" size={18} color={COLORS.primary} style={styles.infoIcon} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Estimated Arrival</Text>
                <Text style={styles.infoValue}>{order.estimatedDeliveryTime}</Text>
              </View>
            </View>
          ) : null}

          {order.deliveryPartner ? (
            <View style={styles.partnerBox}>
              <View style={styles.partnerAvatarBox}>
                <Ionicons name="person" size={22} color={COLORS.primary} />
              </View>
              <View style={styles.partnerDetails}>
                <Text style={styles.partnerName}>{order.deliveryPartner.name}</Text>
                <View style={styles.partnerRatingRow}>
                  <Ionicons name="star" size={12} color={COLORS.starGold} />
                  <Text style={styles.partnerRatingText}>
                    {order.deliveryPartner.rating} Rating
                  </Text>
                  {order.deliveryPartner.vehicleNumber ? (
                    <>
                      <Text style={styles.dotSeparator}>•</Text>
                      <Text style={styles.vehicleText}>
                        {order.deliveryPartner.vehicleNumber}
                      </Text>
                    </>
                  ) : null}
                </View>
              </View>
              {order.deliveryPartner.phone ? (
                <TouchableOpacity
                  style={styles.actionCircleBtn}
                  onPress={() => handleCallPhone(order.deliveryPartner?.phone, 'Delivery partner')}
                >
                  <Ionicons name="call" size={18} color={COLORS.success} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Restaurant & Ordered Items */}
        <View style={styles.card}>
          <View style={styles.restHeaderRow}>
            {order.restaurant.imageUrl ? (
              <Image source={{ uri: order.restaurant.imageUrl }} style={styles.restThumb} />
            ) : (
              <View style={styles.restThumbFallback}>
                <Ionicons name="restaurant" size={20} color={COLORS.primary} />
              </View>
            )}
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.restTitle}>{order.restaurant.name}</Text>
              <Text style={styles.restMeta}>
                Placed {order.placedAt} • #{order.id}
              </Text>
            </View>
            {order.restaurant.phone ? (
              <TouchableOpacity
                style={styles.callRestBtn}
                onPress={() => handleCallPhone(order.restaurant.phone, 'Restaurant')}
              >
                <Ionicons name="call-outline" size={16} color={COLORS.primary} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.itemsDivider} />

          {order.items.map((item: CartItem, index: number) => {
            const { source } = resolveDishImageSource(item.menuItem);
            const customLabel = (item.selectedCustomisations ?? [])
              .map((c: SelectedCustomisation) => c.optionName)
              .join(', ');
            const lineTotal = getCartItemUnitPrice(item) * item.quantity;

            return (
              <View
                key={item.cartItemKey || `${item.menuItem.id}-${index}`}
                style={styles.orderItemRow}
              >
                <Image source={source} style={styles.dishThumb} />
                <View style={styles.dishInfo}>
                  <View style={styles.dishTitleRow}>
                    <VegBadge isVeg={item.menuItem.isVeg} size={13} />
                    <Text style={styles.dishName} numberOfLines={2}>
                      {item.quantity}x {item.menuItem.name}
                    </Text>
                  </View>
                  {customLabel ? (
                    <Text style={styles.dishCustomisation} numberOfLines={2}>
                      {customLabel}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.dishPrice}>{formatINR(lineTotal)}</Text>
              </View>
            );
          })}
        </View>

        {/* Order Receipt Summary */}
        {order.pricing && (
          <View style={styles.card}>
            <View style={styles.receiptHeader}>
              <Text style={styles.receiptTitle}>Bill Summary</Text>
              <Text style={styles.receiptPayment}>{order.paymentMethod}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Item total</Text>
              <Text style={styles.receiptVal}>{formatINR(order.pricing.itemTotal)}</Text>
            </View>
            {order.pricing.discount > 0 && (
              <View style={styles.receiptRow}>
                <Text style={[styles.receiptLabel, { color: COLORS.success }]}>Discount</Text>
                <Text style={[styles.receiptVal, { color: COLORS.success }]}>
                  -{formatINR(order.pricing.discount)}
                </Text>
              </View>
            )}
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Delivery fee</Text>
              <Text style={styles.receiptVal}>
                {order.pricing.deliveryFee === 0 ? 'FREE' : formatINR(order.pricing.deliveryFee)}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Platform fee</Text>
              <Text style={styles.receiptVal}>{formatINR(order.pricing.platformFee)}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Taxes (5% GST)</Text>
              <Text style={styles.receiptVal}>{formatINR(order.pricing.taxes)}</Text>
            </View>
            <View style={styles.receiptDivider} />
            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptTotalLabel}>Total Paid</Text>
              <Text style={styles.receiptTotalVal}>{formatINR(order.pricing.grandTotal)}</Text>
            </View>
          </View>
        )}

        {/* Rate Delivered Order */}
        {order.status === 'DELIVERED' &&
          isAuthenticated &&
          !user?.isGuest &&
          getCustomerApiUrl() && (
            <View style={styles.card}>
              <Text style={styles.receiptTitle}>Rate Your Order</Text>
              {submittedReview ? (
                <View style={{ marginTop: 8, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: COLORS.success }}>
                      Thanks for rating {submittedReview.rating}/5!
                    </Text>
                  </View>
                  {submittedReview.comment ? (
                    <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>
                      “{submittedReview.comment}”
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View style={{ marginTop: 10, gap: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() => setReviewRating(star)}
                        accessibilityLabel={`Rate ${star} stars`}
                      >
                        <Ionicons
                          name={star <= reviewRating ? 'star' : 'star-outline'}
                          size={26}
                          color={star <= reviewRating ? '#F59E0B' : '#D1D5DB'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    value={reviewComment}
                    onChangeText={setReviewComment}
                    placeholder="Share your feedback about the food (optional)"
                    placeholderTextColor={COLORS.textMuted}
                    multiline
                    style={{
                      borderWidth: 1,
                      borderColor: '#E5E7EB',
                      borderRadius: 10,
                      padding: 10,
                      fontSize: 13,
                      color: COLORS.textPrimary,
                      minHeight: 64,
                      textAlignVertical: 'top',
                    }}
                  />
                  {reviewError ? (
                    <Text style={{ fontSize: 12.5, color: '#DC2626' }}>{reviewError}</Text>
                  ) : null}
                  <TouchableOpacity
                    disabled={isSubmittingReview}
                    style={{
                      backgroundColor: COLORS.primary,
                      borderRadius: 10,
                      paddingVertical: 11,
                      alignItems: 'center',
                      opacity: isSubmittingReview ? 0.6 : 1,
                    }}
                    onPress={async () => {
                      if (isSubmittingReview) return;
                      setIsSubmittingReview(true);
                      setReviewError(null);
                      const res = await reviewService.submitOrderReview({
                        orderId: order.id,
                        rating: reviewRating,
                        comment: reviewComment,
                      });
                      setIsSubmittingReview(false);
                      if (res.ok) {
                        setSubmittedReview(res.data);
                      } else {
                        setReviewError(res.message);
                      }
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>
                      {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

        {/* Cancellation policy note when active but no longer cancellable */}
        {!isTerminal && !cancelEligibility.allowed && cancelEligibility.reason ? (
          <View style={styles.policyNoteBox}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.textMuted} />
            <Text style={styles.policyNoteText}>{cancelEligibility.reason}</Text>
          </View>
        ) : null}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Sticky Contextual Action Footer */}
      {(cancelEligibility.allowed || isFailureTerminalStatus(order.status) || order.status === 'DELIVERED') && (
        <View style={styles.footerBar}>
          {cancelEligibility.allowed ? (
            <TouchableOpacity
              style={[styles.cancelBtn, isCancellingOrder && { opacity: 0.7 }]}
              onPress={handleCancelOrder}
              disabled={isCancellingOrder}
            >
              {isCancellingOrder ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <>
                  <Ionicons name="close-circle-outline" size={18} color="#DC2626" style={{ marginRight: 6 }} />
                  <Text style={styles.cancelBtnText}>Cancel Order</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.reorderBtn} onPress={handleReorder}>
              <Ionicons name="refresh" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.reorderBtnText}>Reorder</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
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
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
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
  centerStateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  centerStateTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
    textAlign: 'center',
  },
  centerStateSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  centerActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  retryBtnText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  homeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  homeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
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
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  heroDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  statusHero: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statusSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  deliverTestBtn: {
    marginTop: 10,
    backgroundColor: COLORS.success,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  deliverTestBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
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
    height: 256,
  },
  mapUnavailableBox: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 8,
  },
  mapUnavailableText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  gpsNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  gpsNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  gpsActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  gpsActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  otpCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  otpLeft: {
    flex: 1,
    flexShrink: 1,
  },
  otpLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#92400E',
  },
  otpInstruction: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  otpBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  otpDigits: {
    fontSize: 20,
    fontWeight: '900',
    color: '#92400E',
    letterSpacing: 3,
  },
  otpNoticeCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  otpNoticeText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoIcon: {
    marginTop: 2,
    marginRight: 10,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  infoValue: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  partnerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  partnerAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerDetails: {
    flex: 1,
    marginLeft: 12,
  },
  partnerName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  partnerRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  partnerRatingText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: COLORS.textMuted,
  },
  vehicleText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  actionCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  restThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  restThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  restMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  callRestBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 12,
  },
  orderItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  dishThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    marginRight: 10,
  },
  dishInfo: {
    flex: 1,
    paddingRight: 8,
  },
  dishTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dishName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dishCustomisation: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  dishPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  receiptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  receiptTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  receiptPayment: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  receiptLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  receiptVal: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  receiptDivider: {
    height: 1,
    backgroundColor: '#EEEEEE',
    marginVertical: 8,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  receiptTotalVal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  policyNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    gap: 8,
  },
  policyNoteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  footerBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  reorderBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
