import { create } from 'zustand';
import {
  Coordinates,
  DeliveryLiveLocation,
  MOCK_ACTIVE_ORDER,
  Order,
  OrderStatus,
} from '@zisti/shared';
import {
  cancelOrderById,
  fetchMyOrders,
  fetchOrderById,
  getOrdersApiBaseUrl,
  mapCloudOrderStatus,
} from '../services/orderService';
import type {
  OrderSocketConnectionState,
  RiderAssignedPayload,
} from '../services/orderSocketService';
import {
  RealtimeConnectionState,
  RealtimeSubscription,
  RealtimeTrackingError,
  evaluateLocationFreshness,
  subscribeToOrderLocation,
} from '../services/realtimeTrackingService';
import {
  getOrderCancellationEligibility,
  isValidOrderTransition,
} from '../utils/orderTracking';

interface OrderState {
  activeOrder: Order | null;
  orders: Order[];
  ordersById: Record<string, Order>;
  liveLocation: DeliveryLiveLocation | null;
  riderLocation: Coordinates | null;
  realtimeConnectionState: RealtimeConnectionState;
  orderSocketState: OrderSocketConnectionState;
  realtimeError: RealtimeTrackingError | null;
  isSimulatingRoute: boolean;
  isLoadingOrder: boolean;
  isLoadingOrders: boolean;
  isCancellingOrder: boolean;
  orderError: string | null;
  ordersError: string | null;
  _ordersRequestSeq?: number;
  _orderDetailRequestSeq?: number;
  setActiveOrder: (order: Order) => void;
  updateOrderStatus: (status: OrderStatus) => boolean;
  applyOrderStatusUpdate: (orderId: string, rawStatus: string) => void;
  applyRiderAssigned: (payload: RiderAssignedPayload) => void;
  setOrderSocketState: (state: OrderSocketConnectionState) => void;
  updateRiderLocation: (location: Coordinates) => void;
  applyLiveLocationUpdate: (location: DeliveryLiveLocation) => void;
  subscribeToLiveLocation: (orderId: string) => RealtimeSubscription;
  loadMyOrders: () => Promise<void>;
  loadOrder: (orderId: string) => Promise<void>;
  requestCancelOrder: (
    orderId: string,
    reason?: string
  ) => Promise<{ ok: boolean; message?: string }>;
  startRouteSimulation: () => void;
  stopRouteSimulation: () => void;
}

export const useOrderStore = create<OrderState>((set, get) => {
  let simulationInterval: ReturnType<typeof setInterval> | null = null;

  return {
    activeOrder: __DEV__ && !getOrdersApiBaseUrl() ? MOCK_ACTIVE_ORDER : null,
    orders: [],
    ordersById:
      __DEV__ && !getOrdersApiBaseUrl()
        ? { [MOCK_ACTIVE_ORDER.id]: MOCK_ACTIVE_ORDER }
        : {},
    liveLocation: null,
    riderLocation: null,
    realtimeConnectionState: 'DISCONNECTED',
    orderSocketState: 'DISCONNECTED',
    realtimeError: null,
    isSimulatingRoute: false,
    isLoadingOrder: false,
    isLoadingOrders: false,
    isCancellingOrder: false,
    orderError: null,
    ordersError: null,

    setActiveOrder: (order: Order) => {
      set((state) => ({
        activeOrder: order,
        orders: [order, ...state.orders.filter((o) => o.id !== order.id)],
        ordersById: { ...state.ordersById, [order.id]: order },
        liveLocation: null,
        riderLocation: null,
        orderError: null,
      }));
    },

    updateOrderStatus: (status: OrderStatus) => {
      const order = get().activeOrder;
      if (!order) return false;
      if (!isValidOrderTransition(order.status, status)) {
        return false;
      }
      const updated: Order = { ...order, status };
      set((state) => ({
        activeOrder: updated,
        orders: state.orders.map((o) => (o.id === updated.id ? updated : o)),
        ordersById: { ...state.ordersById, [updated.id]: updated },
      }));
      return true;
    },

    applyOrderStatusUpdate: (orderId: string, rawStatus: string) => {
      const mappedStatus = mapCloudOrderStatus(rawStatus);
      set((state) => {
        const existing =
          state.ordersById[orderId] ||
          (state.activeOrder?.id === orderId ? state.activeOrder : null);
        if (!existing || existing.status === mappedStatus) {
          return state;
        }
        const updated: Order = { ...existing, status: mappedStatus };
        return {
          activeOrder:
            state.activeOrder?.id === orderId ? updated : state.activeOrder,
          orders: state.orders.map((o) => (o.id === orderId ? updated : o)),
          ordersById: { ...state.ordersById, [orderId]: updated },
        };
      });
    },

    applyRiderAssigned: (payload: RiderAssignedPayload) => {
      const riderSource = payload.deliveryPartner || payload.rider;
      if (!payload.orderId || !riderSource) return;
      set((state) => {
        const existing =
          state.ordersById[payload.orderId] ||
          (state.activeOrder?.id === payload.orderId ? state.activeOrder : null);
        if (!existing) return state;
        const updated: Order = {
          ...existing,
          deliveryPartner: {
            id: riderSource.id || payload.riderId || existing.deliveryPartner?.id || 'rider',
            name: riderSource.name || existing.deliveryPartner?.name || 'Delivery Partner',
            phone: riderSource.phone || existing.deliveryPartner?.phone || '',
            rating: Number(riderSource.rating ?? existing.deliveryPartner?.rating ?? 0),
            vehicleNumber:
              riderSource.vehicleNumber || existing.deliveryPartner?.vehicleNumber || '',
            currentLocation:
              existing.deliveryPartner?.currentLocation || { latitude: 0, longitude: 0 },
          },
        };
        return {
          activeOrder:
            state.activeOrder?.id === payload.orderId ? updated : state.activeOrder,
          orders: state.orders.map((o) => (o.id === payload.orderId ? updated : o)),
          ordersById: { ...state.ordersById, [payload.orderId]: updated },
        };
      });
    },

    setOrderSocketState: (orderSocketState: OrderSocketConnectionState) => {
      set({ orderSocketState });
    },

    updateRiderLocation: (location: Coordinates) => {
      set({ riderLocation: location });
    },

    applyLiveLocationUpdate: (location: DeliveryLiveLocation) => {
      if (location.isSimulated && !__DEV__) {
        return;
      }
      const availability = evaluateLocationFreshness(location);
      if (availability === 'UNAVAILABLE') {
        set({ liveLocation: null, riderLocation: null });
        return;
      }
      set({
        liveLocation: { ...location, availability },
        riderLocation: { latitude: location.latitude, longitude: location.longitude },
        realtimeError: null,
      });
    },

    subscribeToLiveLocation: (orderId: string) => {
      return subscribeToOrderLocation(orderId, {
        onLocationUpdate: (location) => {
          get().applyLiveLocationUpdate(location);
        },
        onConnectionChange: (realtimeConnectionState) => {
          set({ realtimeConnectionState });
        },
        onError: (realtimeError) => {
          set({ realtimeError });
        },
      });
    },

    loadMyOrders: async () => {
      const seq = (get()._ordersRequestSeq ?? 0) + 1;
      set({ _ordersRequestSeq: seq, isLoadingOrders: true, ordersError: null });
      try {
        const result = await fetchMyOrders();
        if (seq !== get()._ordersRequestSeq) {
          return;
        }
        if (result.ok) {
          const ordersById: Record<string, Order> = {};
          for (const o of result.orders) {
            ordersById[o.id] = o;
          }
          const firstActive =
            result.orders.find(
              (o) =>
                o.status !== 'DELIVERED' &&
                o.status !== 'CANCELLED' &&
                o.status !== 'REJECTED' &&
                o.status !== 'FAILED'
            ) || null;
          set((prev) => ({
            orders: result.orders,
            ordersById: { ...prev.ordersById, ...ordersById },
            activeOrder: firstActive,
            isLoadingOrders: false,
            ordersError: null,
          }));
        } else {
          set({
            isLoadingOrders: false,
            ordersError: result.message,
          });
        }
      } catch (err) {
        if (seq !== get()._ordersRequestSeq) {
          return;
        }
        set({
          isLoadingOrders: false,
          ordersError:
            err instanceof Error && err.message
              ? err.message
              : 'Unable to load your orders right now.',
        });
      }
    },

    loadOrder: async (orderId: string) => {
      const cleanedId = (orderId || '').trim();
      if (!cleanedId) {
        set({ isLoadingOrder: false, orderError: 'Order ID is missing.' });
        return;
      }
      const state = get();
      const cached =
        state.ordersById[cleanedId] ||
        (state.activeOrder && state.activeOrder.id === cleanedId
          ? state.activeOrder
          : null);

      const seq = (state._orderDetailRequestSeq ?? 0) + 1;
      set({ _orderDetailRequestSeq: seq, isLoadingOrder: true, orderError: null });

      try {
        const result = await fetchOrderById(cleanedId, cached);
        if (seq !== get()._orderDetailRequestSeq) {
          return;
        }
        if (result.ok) {
          set((prev) => ({
            activeOrder: result.order,
            orders: prev.orders.some((o) => o.id === result.order.id)
              ? prev.orders.map((o) => (o.id === result.order.id ? result.order : o))
              : prev.orders,
            ordersById: { ...prev.ordersById, [result.order.id]: result.order },
            isLoadingOrder: false,
            orderError: null,
          }));
        } else {
          set((prev) => {
            const shouldClearUnauthorized =
              result.code === 'UNAUTHORIZED' || result.code === 'NOT_FOUND';
            const nextById = { ...prev.ordersById };
            if (shouldClearUnauthorized) {
              delete nextById[cleanedId];
            }
            return {
              activeOrder:
                shouldClearUnauthorized && prev.activeOrder?.id === cleanedId
                  ? null
                  : prev.activeOrder,
              ordersById: nextById,
              isLoadingOrder: false,
              orderError: result.message,
            };
          });
        }
      } catch (err) {
        if (seq !== get()._orderDetailRequestSeq) {
          return;
        }
        set({
          isLoadingOrder: false,
          orderError:
            err instanceof Error && err.message
              ? err.message
              : 'Unable to load order details right now.',
        });
      }
    },

    requestCancelOrder: async (orderId: string, reason?: string) => {
      const state = get();
      if (state.isCancellingOrder) {
        return {
          ok: false,
          message: 'Cancellation request is already in progress.',
        };
      }
      const targetOrder =
        state.ordersById[orderId] ||
        (state.activeOrder?.id === orderId ? state.activeOrder : null);

      const eligibility = getOrderCancellationEligibility(targetOrder);
      if (!eligibility.allowed) {
        return {
          ok: false,
          message: eligibility.reason || 'This order can no longer be cancelled.',
        };
      }

      set({ isCancellingOrder: true });
      try {
        const result = await cancelOrderById(orderId, reason);
        if (result.ok) {
          set((prev) => ({
            _orderDetailRequestSeq: (prev._orderDetailRequestSeq ?? 0) + 1,
            activeOrder:
              prev.activeOrder?.id === result.order.id ? result.order : prev.activeOrder,
            orders: prev.orders.map((o) =>
              o.id === result.order.id ? result.order : o
            ),
            ordersById: { ...prev.ordersById, [result.order.id]: result.order },
            isCancellingOrder: false,
          }));
          await get().loadOrder(orderId);
          return { ok: true };
        }

        set({ isCancellingOrder: false });
        return { ok: false, message: result.message };
      } catch (err) {
        set({ isCancellingOrder: false });
        return {
          ok: false,
          message:
            err instanceof Error && err.message
              ? err.message
              : 'Unable to cancel order right now.',
        };
      }
    },

    startRouteSimulation: () => {
      if (!__DEV__) return;
      if (simulationInterval) clearInterval(simulationInterval);
      set({ isSimulatingRoute: true });

      const order = get().activeOrder;
      const waypoints: Coordinates[] = [
        { latitude: 12.9165, longitude: 77.6512 },
        { latitude: 12.9158, longitude: 77.6501 },
        { latitude: 12.9150, longitude: 77.6489 },
        { latitude: 12.9142, longitude: 77.6478 },
        { latitude: 12.9135, longitude: 77.6465 },
        { latitude: 12.9128, longitude: 77.6455 },
        { latitude: 12.9121, longitude: 77.6446 },
      ];

      let step = 0;
      const emitStep = (coord: Coordinates) => {
        const simulatedPayload: DeliveryLiveLocation = {
          orderId: order?.id || 'DEV-ORDER',
          deliveryPartnerId: order?.deliveryPartner?.id || 'DEV-PARTNER',
          latitude: coord.latitude,
          longitude: coord.longitude,
          heading: 215,
          speed: 6.5,
          accuracy: 10,
          updatedAt: new Date().toISOString(),
          availability: 'SIMULATED_DEV',
          isSimulated: true,
        };
        set({
          liveLocation: simulatedPayload,
          riderLocation: coord,
        });
      };

      emitStep(waypoints[0]);
      step = 1;

      simulationInterval = setInterval(() => {
        if (step < waypoints.length) {
          emitStep(waypoints[step]);
          step += 1;
        } else {
          if (simulationInterval) clearInterval(simulationInterval);
          simulationInterval = null;
          set({ isSimulatingRoute: false });
        }
      }, 2000);
    },

    stopRouteSimulation: () => {
      if (simulationInterval) {
        clearInterval(simulationInterval);
        simulationInterval = null;
      }
      set({ isSimulatingRoute: false });
    },
  };
});
