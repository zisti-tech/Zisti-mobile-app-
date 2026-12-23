import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, OrderStatus } from '@zisti/shared';
import { getOrderTimelineState } from '../utils/orderTracking';

interface Props {
  currentStatus: OrderStatus;
  placedTime?: string;
  estimatedDeliveryTime?: string;
  statusTimestamps?: Partial<Record<OrderStatus, string>>;
  cancellationReason?: string;
}

export const OrderProgressTimeline: React.FC<Props> = ({
  currentStatus,
  placedTime,
  estimatedDeliveryTime,
  statusTimestamps,
  cancellationReason,
}) => {
  const { steps, terminalOutcome } = getOrderTimelineState({
    currentStatus,
    statusTimestamps,
    placedAt: placedTime,
    estimatedDeliveryTime,
    cancellationReason,
  });

  return (
    <View style={styles.container}>
      {terminalOutcome && (
        <View style={styles.terminalBanner}>
          <Ionicons name="close-circle" size={20} color="#DC2626" style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.terminalTitle}>{terminalOutcome.title}</Text>
            <Text style={styles.terminalDesc}>{terminalOutcome.description}</Text>
            {terminalOutcome.time ? (
              <Text style={styles.terminalTime}>{terminalOutcome.time}</Text>
            ) : null}
          </View>
        </View>
      )}

      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;

        return (
          <View key={step.status} style={styles.stepRow}>
            <View style={styles.indicatorCol}>
              <View
                style={[
                  styles.circle,
                  step.completed && styles.circlePassed,
                  step.active && styles.circleCurrent,
                ]}
              >
                {step.completed ? (
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                ) : step.active ? (
                  <View style={styles.currentDot} />
                ) : (
                  <View style={styles.pendingDot} />
                )}
              </View>
              {!isLast && (
                <View
                  style={[
                    styles.verticalLine,
                    step.completed ? styles.linePassed : styles.linePending,
                  ]}
                />
              )}
            </View>

            <View style={styles.textCol}>
              <Text
                style={[
                  styles.stepTitle,
                  (step.completed || step.active) && styles.stepTitleActive,
                  step.active && styles.stepTitleCurrent,
                ]}
              >
                {step.title}
              </Text>
              {step.time ? <Text style={styles.stepTime}>{step.time}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  terminalBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  terminalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B91C1C',
  },
  terminalDesc: {
    fontSize: 12,
    color: '#7F1D1D',
    marginTop: 2,
    lineHeight: 17,
  },
  terminalTime: {
    fontSize: 11,
    color: '#991B1B',
    marginTop: 4,
    fontWeight: '600',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 42,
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
    borderColor: COLORS.primary,
    backgroundColor: '#FEF2F2',
  },
  currentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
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
    minHeight: 22,
    marginVertical: 2,
  },
  linePassed: {
    backgroundColor: COLORS.success,
  },
  linePending: {
    backgroundColor: '#E5E7EB',
  },
  textCol: {
    flex: 1,
    paddingLeft: 10,
    paddingBottom: 12,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  stepTitleActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  stepTitleCurrent: {
    color: COLORS.primary,
  },
  stepTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
