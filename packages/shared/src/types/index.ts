export type VegStatus = 'VEG' | 'NON_VEG';

export interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  isGuest?: boolean;
  gender?: string;
  dob?: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  rating?: number;
  imageUrl: string;
  category: string;
  isAvailable: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  tagline: string;
  imageUrl: string;
  rating: number;
  ratingCount: string;
  deliveryTimeMins: string;
  priceForTwo: number;
  cuisines: string[];
  isPureVeg: boolean;
  featuredOffer?: string;
  freeDeliveryThreshold?: number;
  address: {
    area: string;
    city: string;
    fullAddress: string;
    coordinates: Coordinates;
  };
  menuCategories: string[];
  menuItems: MenuItem[];
}

export interface CartItem {
  restaurantId: string;
  restaurantName: string;
  menuItem: MenuItem;
  quantity: number;
}

export interface Coupon {
  code: string;
  title: string;
  description: string;
  discountPercentage?: number;
  maxDiscount?: number;
  flatDiscount?: number;
  minOrderValue: number;
}

export interface BillBreakdown {
  itemTotal: number;
  discount: number;
  deliveryFee: number;
  platformFee: number;
  taxes: number;
  grandTotal: number;
}

export type OrderStatus =
  | 'ORDER_PLACED'
  | 'PREPARING'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderTimelineStep {
  status: OrderStatus;
  title: string;
  time?: string;
  completed: boolean;
  active: boolean;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: {
    label: string; // 'Home' | 'Work' | 'Other'
    addressLine: string;
    city: string;
    pincode: string;
    coordinates: Coordinates;
  };
  restaurant: {
    id: string;
    name: string;
    address: string;
    coordinates: Coordinates;
  };
  items: CartItem[];
  pricing: BillBreakdown;
  couponApplied?: Coupon | null;
  paymentMethod: 'UPI' | 'CARD' | 'COD' | 'WALLET';
  status: OrderStatus;
  otp: string; // e.g. "4821"
  placedAt: string;
  estimatedDeliveryTime: string;
  deliveryPartner?: {
    id: string;
    name: string;
    phone: string;
    rating: number;
    vehicleNumber: string;
    currentLocation: Coordinates;
  };
}

export interface DeliveryPartnerProfile {
  id: string;
  name: string;
  phone: string;
  avatarUrl: string;
  isOnline: boolean;
  rating: number;
  totalEarningsToday: number;
  totalDeliveriesToday: number;
  onDutyHoursToday: number;
  currentLocation: Coordinates;
}

export interface DeliveryOffer {
  id: string;
  orderId: string;
  payout: number;
  basePay: number;
  incentive: number;
  pickupRestaurantName: string;
  pickupArea: string;
  pickupDistanceKm: number;
  dropCustomerName: string;
  dropArea: string;
  dropDistanceKm: number;
  totalDistanceKm: number;
  estimatedDurationMins: number;
  expiresInSeconds: number;
  orderItemsSummary: string;
  pickupCoordinates: Coordinates;
  dropCoordinates: Coordinates;
}

export interface DeliveryHistoryItem {
  orderId: string;
  time: string;
  date: string;
  amount: number;
  pickup: string;
  drop: string;
  status: 'COMPLETED' | 'CANCELLED';
}
