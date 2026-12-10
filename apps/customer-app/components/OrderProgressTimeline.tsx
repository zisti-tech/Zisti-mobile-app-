import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, OrderStatus } from '@zisti/shared';

interface Props {
  currentStatus: OrderStatus;
  placedTime?: string;
  preparingTime?: string;
  pickedUpTime?: string;
  outForDeliveryTime?: string;
  estimatedDeliveryTime?: string;
}

export const OrderProgressTimeline: React.FC<Props> = ({
  currentStatus,
  placedTime = '12:15 PM',
  preparingTime = '12:22 PM',
  pickedUpTime = '12:35 PM',
  outForDeliveryTime = '12:40 PM',
  estimatedDeliveryTime = 'Expected by 12:55 PM',
}) => {
  const steps: { key: OrderStatus; label: string; time: string; index: number }[] = [
    { key: 'ORDER_PLACED', label: 'Order Placed', time: placedTime, index: 1 },
    { key: 'PREPARING', label: 'Preparing Your Food', time: preparingTime, index: 2 },
    { key: 'PICKED_UP', label: 'Picked Up by Delivery Partner', time: pickedUpTime, index: 3 },
    { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', time: outForDeliveryTime, index: 4 },
    { key: 'DELIVERED', label: 'Delivered', time: estimatedDeliveryTime, index: 5 },
  ];

  const statusOrder: Record<OrderStatus, number> = {
    ORDER_PLACED: 1,
    PREPARING: 2,
    PICKED_UP: 3,
    OUT_FOR_DELIVERY: 4,
    DELIVERED: 5,
    CANCELLED: 0,
  };

  const currentIndex = statusOrder[currentStatus] || 4;

  return (
    <View style={styles.container}>
      {steps.map((step, idx) => {
        const isPassed = step.index < currentIndex;
        const isCurrent = step.index === currentIndex;
        const isLast = idx === steps.length - 1;

        return (
          <View key={step.key} style={styles.stepRow}>
            {/* Timeline icon + vertical line */}
            <View style={styles.indicatorCol}>
              <View
                style={[
                  styles.circle,
                  isPassed && styles.circlePassed,
                  isCurrent && styles.circleCurrent,
                ]}
              >
                {isPassed ? (
                  <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                ) : isCurrent ? (
                  <View style={styles.currentDot} />
                ) : (
                  <View style={styles.pendingDot} />
                )}
              </View>
              {!isLast && (
                <View
                  style={[
                    styles.verticalLine,
                    isPassed ? styles.linePassed : styles.linePending,
                  ]}
                />
              )}
            </View>

            {/* Step text & time */}
            <View style={styles.textCol}>
              <Text
                style={[
                  styles.stepTitle,
                  (isPassed || isCurrent) && styles.stepTitleActive,
                ]}
              >
                {step.label}
              </Text>
              <Text style={styles.stepTime}>{step.time}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 48,
  },
  indicatorCol: {
    alignItems: 'center',
    width: 28,
  },
  circle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  circlePassed: {
    borderColor: COLORS.success,
    backgroundColor: COLORS.success,
  },
  circleCurrent: {
    borderColor: COLORS.success,
    backgroundColor: '#FFFFFF',
  },
  currentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  pendingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
  },
  verticalLine: {
    width: 2,
    flex: 1,
    marginTop: 2,
    marginBottom: 2,
  },
  linePassed: {
    backgroundColor: COLORS.success,
  },
  linePending: {
    backgroundColor: '#E5E7EB',
  },
  textCol: {
    marginLeft: 12,
    paddingTop: 1,
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  stepTitleActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  stepTime: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
