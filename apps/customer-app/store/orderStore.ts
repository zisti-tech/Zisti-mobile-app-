import { create } from 'zustand';
import { Coordinates, MOCK_ACTIVE_ORDER, Order, OrderStatus } from '@zisti/shared';

interface OrderState {
  activeOrder: Order | null;
  riderLocation: Coordinates;
  isSimulatingRoute: boolean;
  setActiveOrder: (order: Order) => void;
  updateOrderStatus: (status: OrderStatus) => void;
  updateRiderLocation: (location: Coordinates) => void;
  startRouteSimulation: () => void;
  stopRouteSimulation: () => void;
}

export const useOrderStore = create<OrderState>((set, get) => {
  let simulationInterval: any = null;

  return {
    activeOrder: MOCK_ACTIVE_ORDER,
    riderLocation: MOCK_ACTIVE_ORDER.deliveryPartner?.currentLocation || {
      latitude: 12.9142,
      longitude: 77.6478,
    },
    isSimulatingRoute: false,

    setActiveOrder: (order: Order) => {
      set({
        activeOrder: order,
        riderLocation: order.deliveryPartner?.currentLocation || {
          latitude: 12.9142,
          longitude: 77.6478,
        },
      });
    },

    updateOrderStatus: (status: OrderStatus) => {
      const order = get().activeOrder;
      if (!order) return;
      set({
        activeOrder: {
          ...order,
          status,
        },
      });
    },

    updateRiderLocation: (location: Coordinates) => {
      set({ riderLocation: location });
    },

    startRouteSimulation: () => {
      if (simulationInterval) clearInterval(simulationInterval);
      set({ isSimulatingRoute: true });

      // Waypoints from Spice Villa (12.9165, 77.6512) to Customer (12.9121, 77.6446)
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
      simulationInterval = setInterval(() => {
        if (step < waypoints.length) {
          set({ riderLocation: waypoints[step] });
          step += 1;
        } else {
          clearInterval(simulationInterval);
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
