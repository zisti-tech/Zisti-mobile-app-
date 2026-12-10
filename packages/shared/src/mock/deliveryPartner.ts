import { DeliveryHistoryItem, DeliveryOffer, DeliveryPartnerProfile } from '../types';

export const MOCK_DELIVERY_PARTNER: DeliveryPartnerProfile = {
  id: 'DP-6087',
  name: 'Vikram Singh',
  phone: '+91 98765 01234',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
  isOnline: true,
  rating: 4.9,
  totalEarningsToday: 520,
  totalDeliveriesToday: 5,
  onDutyHoursToday: 4.2,
  currentLocation: {
    latitude: 12.9142,
    longitude: 77.6478,
  },
};

export const MOCK_NEW_OFFER: DeliveryOffer = {
  id: 'offer-901',
  orderId: 'Z123456',
  payout: 62,
  basePay: 40,
  incentive: 22,
  pickupRestaurantName: 'Spice Villa',
  pickupArea: 'HSR Layout',
  pickupDistanceKm: 2.1,
  dropCustomerName: 'Rahul Sharma',
  dropArea: 'Koramangala',
  dropDistanceKm: 4.5,
  totalDistanceKm: 6.6,
  estimatedDurationMins: 22,
  expiresInSeconds: 20,
  orderItemsSummary: 'Chicken Biryani x1, Garlic Naan x1',
  pickupCoordinates: {
    latitude: 12.9165,
    longitude: 77.6512,
  },
  dropCoordinates: {
    latitude: 12.9121,
    longitude: 77.6446,
  },
};

export const MOCK_DELIVERY_HISTORY: DeliveryHistoryItem[] = [
  {
    orderId: '#Z123456',
    time: '12:45 PM',
    date: 'Today',
    amount: 52,
    pickup: 'Spice Villa (HSR Layout)',
    drop: 'Koramangala 4th Block',
    status: 'COMPLETED',
  },
  {
    orderId: '#Z123455',
    time: '11:20 AM',
    date: 'Today',
    amount: 48,
    pickup: 'The Biryani House',
    drop: 'HSR Sector 2',
    status: 'COMPLETED',
  },
  {
    orderId: '#Z123454',
    time: '10:15 AM',
    date: 'Today',
    amount: 42,
    pickup: 'South Spice',
    drop: 'BTM 2nd Stage',
    status: 'COMPLETED',
  },
  {
    orderId: '#Z123453',
    time: '09:05 AM',
    date: 'Today',
    amount: 65,
    pickup: 'Tandoori Nights',
    drop: 'Bellandur Green Glen',
    status: 'COMPLETED',
  },
  {
    orderId: '#Z123452',
    time: '08:15 AM',
    date: 'Today',
    amount: 55,
    pickup: 'Breakfast Club',
    drop: 'HSR Sector 6',
    status: 'COMPLETED',
  },
];
