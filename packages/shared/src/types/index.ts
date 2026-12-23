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

export type DeliveryLocationAvailability =
  | 'LIVE'
  | 'STALE'
  | 'UNAVAILABLE'
  | 'SIMULATED_DEV';

export interface DeliveryLiveLocation {
  orderId: string;
  deliveryPartnerId: string;
  latitude: number;
  longitude: number;
  heading?: number | null;
  speed?: number | null;
  accuracy?: number | null;
  updatedAt: string;
  availability: DeliveryLocationAvailability;
  isSimulated?: boolean;
}

export interface MenuCustomisationOption {
  id: string;
  name: string;
  additionalPrice: number;
  isVeg?: boolean;
  isDefault?: boolean;
  isAvailable?: boolean;
}

export interface MenuCustomisationGroup {
  id: string;
  title: string;
  selectionType: 'SINGLE' | 'MULTIPLE';
  required?: boolean;
  minSelections?: number;
  maxSelections?: number;
  options: MenuCustomisationOption[];
}

export interface SelectedCustomisation {
  groupId: string;
  groupTitle: string;
  optionId: string;
  optionName: string;
  additionalPrice: number;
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
  customisationGroups?: MenuCustomisationGroup[];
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
  cartItemKey?: string;
  restaurantId: string;
  restaurantName: string;
  menuItem: MenuItem;
  quantity: number;
  selectedCustomisations?: SelectedCustomisation[];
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
  | 'ORDER_CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'FAILED';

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
    imageUrl?: string;
    phone?: string;
    coordinates: Coordinates;
  };
  items: CartItem[];
  pricing: BillBreakdown;
  couponApplied?: Coupon | null;
  paymentMethod: 'UPI' | 'CARD' | 'COD' | 'WALLET';
  status: OrderStatus;
  otp: string; // Backend-issued delivery verification OTP
  otpExpiresAt?: string;
  placedAt: string;
  estimatedDeliveryTime: string;
  statusTimestamps?: Partial<Record<OrderStatus, string>>;
  cancellationReason?: string;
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

// --- Scratch & Win Rewards ---
export type ScratchCardStatus = 'LOCKED' | 'READY_TO_SCRATCH' | 'AVAILABLE' | 'REDEEMED';

export interface QualifyingOrderRecord {
  orderId: string;
  customerId: string;
  orderAmount: number;
  orderStatus: 'DELIVERED' | 'COMPLETED' | 'CANCELLED' | 'FAILED' | 'REFUNDED';
  scratchCardId: string;
  pieceNumber: number; // 1..4
  qualifiedAt: string;
}

export interface RewardCodeRecord {
  id: string;
  code: string;
  scratchCardId: string;
  customerId: string;
  discountAmount: number;
  minOrderValue: number;
  title: string;
  status: 'ACTIVE' | 'USED';
  createdAt: string;
  redeemedAt?: string;
  orderReference?: string;
}

export interface ScratchCard {
  id: string;
  customerId: string;
  cardNumber: number;
  piecesUnlocked: number; // 0..4
  qualifyingOrderIds: string[];
  status: ScratchCardStatus;
  rewardCode?: RewardCodeRecord | null;
  completedAt?: string;
  scratchedAt?: string;
}

// --- Meal Pass Wallet ---
export type WalletTransactionType = 'DEPOSIT' | 'BONUS_10_PERCENT' | 'ORDER_DEBIT';
export type WalletTransactionStatus = 'SUCCESS' | 'FAILED' | 'CANCELLED';

export interface WalletTransaction {
  id: string;
  customerId: string;
  idempotencyKey: string;
  paymentReference: string;
  type: WalletTransactionType;
  amount: number;
  bonusAmount: number;
  status: WalletTransactionStatus;
  description: string;
  orderReference?: string;
  createdAt: string;
}

export interface WalletAccount {
  customerId: string;
  depositedBalance: number;
  bonusBalance: number;
  totalBalance: number;
  transactions: WalletTransaction[];
}

// --- Food Packages ---
export interface MonthlyLunchPlan {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  durationDays: number;
  isVegOnly: boolean;
  mealsPerDay: string;
  highlightBadge?: string;
  dailyMenuPreview: { day: string; menu: string }[];
}

export interface MonthlyLunchSubscription {
  id: string;
  customerId: string;
  planId: string;
  planName: string;
  price: number;
  durationDays: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'PAUSED' | 'CANCELLED';
  deliveryAddress: string;
  mealPreference: 'VEG' | 'NON_VEG';
  createdAt: string;
}

export interface MiniPartyPackage {
  id: string;
  name: string;
  guestRangeLabel: string;
  minGuests: number;
  maxGuests: number;
  price: number;
  isVegOptionAvailable: boolean;
  items: { name: string; quantity: string; isVeg: boolean }[];
}

export interface MiniPartyOrder {
  id: string;
  customerId: string;
  packageId: string;
  packageName: string;
  guestCount: number;
  eventDate: string;
  deliveryTime: string;
  deliveryAddress: string;
  specialInstructions: string;
  itemSubtotal: number;
  taxes: number;
  deliveryFee: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'PREPARING' | 'DELIVERED';
  createdAt: string;
}

export interface SchoolOfficePlan {
  id: string;
  name: string;
  category: 'SCHOOL' | 'OFFICE';
  pricePerBox: number;
  description: string;
  sampleItems: string[];
  isVeg: boolean;
}

export interface SchoolOfficeOrder {
  id: string;
  customerId: string;
  planId: string;
  planName: string;
  category: 'SCHOOL' | 'OFFICE';
  frequency: 'DAILY' | 'RECURRING';
  recurringDays?: number;
  organizationName: string;
  deliveryLocation: string;
  boxCount: number;
  deliveryDate: string;
  deliveryTime: string;
  totalPrice: number;
  status: 'REQUESTED' | 'CONFIRMED';
  createdAt: string;
}

export interface SundayPackageMeal {
  slot: 'Breakfast' | 'Lunch' | 'Dinner';
  title: string;
  items: string[];
  hasNonVegOption: boolean;
  nonVegHighlight?: string;
}

export interface SundayFamilyPackage {
  id: string;
  name: string;
  servesCount: number;
  price: number;
  tagline: string;
  meals: SundayPackageMeal[];
}

export interface SundayFamilyOrder {
  id: string;
  customerId: string;
  packageId: string;
  packageName: string;
  sundayDate: string;
  foodPreference: 'STANDARD_WITH_NON_VEG' | 'EXTRA_SPICY' | 'MILD_FAMILY';
  specialInstructions: string;
  deliveryAddress: string;
  totalPrice: number;
  status: 'CONFIRMED' | 'PREPARING' | 'DELIVERED';
  createdAt: string;
}

// ==========================================
// Restaurant Partner App Types
// ==========================================

export type RestaurantOrderStage =
  | 'INCOMING'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'COMPLETED'
  | 'CANCELLED';

export interface RestaurantOrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  isVeg: boolean;
}

export interface RestaurantPartnerOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryArea: string;
  amount: number;
  paymentType: 'ONLINE_PAID' | 'COD';
  timerRemaining: string;
  placedAt: string;
  stage: RestaurantOrderStage;
  prepMinutes: number;
  items: RestaurantOrderItem[];
  cookingNotes?: string;
  riderName?: string;
  rejectionReason?: string;
}

export interface RestaurantPartnerProfile {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  area: string;
  city: string;
  cuisines: string[];
  rating: number;
  ratingCount: string;
  avatarUrl: string;
  isOnline: boolean;
  prepTimeMins: number;
  autoAcceptOrders: boolean;
  soundAlertsEnabled: boolean;
  openingHours: string;
  closingHours: string;
  busyMode: boolean;
}

export interface RestaurantPayoutRecord {
  id: string;
  periodLabel: string;
  grossSales: number;
  commissionFee: number;
  netPayout: number;
  status: 'SETTLED' | 'PROCESSING' | 'SCHEDULED';
  settledDate: string;
  utrReference: string;
}

export interface RestaurantReviewRecord {
  id: string;
  orderId: string;
  customerName: string;
  rating: number;
  comment: string;
  orderedItems: string[];
  createdAt: string;
  reply?: string;
}

export interface RestaurantAnalyticsSummary {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  avgOrderValue: number;
  acceptanceRate: number;
  avgPrepMins: number;
  topDishes: {
    name: string;
    ordersCount: number;
    revenue: number;
    isVeg: boolean;
  }[];
  hourlyOrders: { label: string; count: number }[];
}
