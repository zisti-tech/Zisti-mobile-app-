import { COLORS } from '@zisti/shared';
import type { DeliveryTaskStatus } from '../store/deliveryStore';

export const DELIVERY_THEME = {
  primary: COLORS.primary,
  background: '#F7F8FA',
  card: '#FFFFFF',
  textPrimary: '#171717',
  textSecondary: '#777777',
  success: '#16A36A',
  warning: '#F59E0B',
  error: '#DC2626',
  border: '#EEEEEE',
} as const;

export function getGreetingForHour(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function getPartnerInitials(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'DP';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const DELIVERY_LIFECYCLE_STAGES = [
  { key: 'EN_ROUTE_PICKUP', label: 'Navigate to Restaurant' },
  { key: 'AT_RESTAURANT', label: 'Arrived at Restaurant' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'EN_ROUTE_DROP', label: 'Navigate to Customer' },
  { key: 'ARRIVED', label: 'Arrived at Customer' },
  { key: 'VERIFY_OTP', label: 'Verify Delivery OTP' },
  { key: 'DELIVERED', label: 'Delivery Completed' },
] as const;

export interface DeliveryStageSummary {
  stepIndex: number;
  stageLabel: string;
  destinationType: 'RESTAURANT' | 'CUSTOMER';
  primaryActionLabel: string;
  primaryActionKind: 'EXTERNAL_MAPS' | 'BACKEND_STAGE' | 'VERIFY_OTP';
}

export function getDeliveryStageSummary(
  status: DeliveryTaskStatus
): DeliveryStageSummary {
  switch (status) {
    case 'EN_ROUTE_PICKUP':
      return {
        stepIndex: 0,
        stageLabel: 'Navigating to Restaurant',
        destinationType: 'RESTAURANT',
        primaryActionLabel: 'Navigate to Restaurant',
        primaryActionKind: 'EXTERNAL_MAPS',
      };
    case 'AT_RESTAURANT':
      return {
        stepIndex: 1,
        stageLabel: 'Arrived at Restaurant',
        destinationType: 'RESTAURANT',
        primaryActionLabel: 'Confirm Pickup',
        primaryActionKind: 'BACKEND_STAGE',
      };
    case 'PICKED_UP':
      return {
        stepIndex: 2,
        stageLabel: 'Order Picked Up',
        destinationType: 'CUSTOMER',
        primaryActionLabel: 'Navigate to Customer',
        primaryActionKind: 'EXTERNAL_MAPS',
      };
    case 'EN_ROUTE_DROP':
      return {
        stepIndex: 3,
        stageLabel: 'Navigating to Customer',
        destinationType: 'CUSTOMER',
        primaryActionLabel: 'Navigate to Customer',
        primaryActionKind: 'EXTERNAL_MAPS',
      };
    case 'ARRIVED':
      return {
        stepIndex: 5,
        stageLabel: 'Arrived at Customer',
        destinationType: 'CUSTOMER',
        primaryActionLabel: 'Verify Delivery OTP',
        primaryActionKind: 'VERIFY_OTP',
      };
  }
}

export function isOfferExpired(
  remainingSeconds: number | null | undefined
): boolean {
  if (remainingSeconds === null || remainingSeconds === undefined) return false;
  return remainingSeconds <= 0;
}
