import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  DELIVERY_LIFECYCLE_STAGES,
  DELIVERY_THEME,
} from '../utils/deliveryUiHelpers';

interface Props {
  activeStepIndex: number;
}

export const DeliveryProgress: React.FC<Props> = ({ activeStepIndex }) => {
  const safeIdx = Math.max(
    0,
    Math.min(DELIVERY_LIFECYCLE_STAGES.length - 1, activeStepIndex)
  );
  const activeStage = DELIVERY_LIFECYCLE_STAGES[safeIdx];

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.stageLabel}>{activeStage.label}</Text>
        <Text style={styles.stepCounter}>
          Step {safeIdx + 1}/{DELIVERY_LIFECYCLE_STAGES.length}
        </Text>
      </View>

      <View style={styles.barsRow}>
        {DELIVERY_LIFECYCLE_STAGES.map((stage, idx) => {
          const isCompleted = idx < safeIdx;
          const isCurrent = idx === safeIdx;
          return (
            <View
              key={stage.key}
              style={[
                styles.segment,
                isCompleted && styles.segmentCompleted,
                isCurrent && styles.segmentCurrent,
              ]}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stageLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  stepCounter: {
    fontSize: 11.5,
    fontWeight: '700',
    color: DELIVERY_THEME.primary,
  },
  barsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
  },
  segmentCompleted: {
    backgroundColor: DELIVERY_THEME.success,
  },
  segmentCurrent: {
    backgroundColor: DELIVERY_THEME.primary,
  },
});
