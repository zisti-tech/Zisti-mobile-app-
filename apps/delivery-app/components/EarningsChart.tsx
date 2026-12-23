import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import type { EarningsDailyPoint } from '../utils/earningsHelpers';

interface Props {
  points: EarningsDailyPoint[];
}

export const EarningsChart: React.FC<Props> = ({ points }) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const maxAmount = points.reduce(
    (max, item) => (item.amount > max ? item.amount : max),
    0,
  );
  const selectedPoint =
    points.find((p) => p.dateKey === selectedKey) ??
    (points.length > 0 ? points[points.length - 1] : null);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Weekly Earnings Trend</Text>
          <Text style={styles.subtitle}>
            Tap a day to inspect completed deliveries
          </Text>
        </View>
        <Ionicons
          name="bar-chart-outline"
          size={18}
          color={DELIVERY_THEME.primary}
        />
      </View>

      {points.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons
            name="analytics-outline"
            size={24}
            color={DELIVERY_THEME.textSecondary}
          />
          <Text style={styles.emptyTitle}>No earnings chart data yet</Text>
          <Text style={styles.emptyText}>
            Daily earnings bars will appear here once multi-day history is available from the backend.
          </Text>
        </View>
      ) : (
        <>
          {selectedPoint ? (
            <View style={styles.tooltipBanner}>
              <Text style={styles.tooltipDate}>{selectedPoint.label}</Text>
              <Text style={styles.tooltipValue}>
                {formatINR(selectedPoint.amount)} • {selectedPoint.deliveries}{' '}
                {selectedPoint.deliveries === 1 ? 'delivery' : 'deliveries'}
              </Text>
            </View>
          ) : null}

          <View style={styles.barsContainer}>
            {points.map((point) => {
              const isSelected = selectedPoint?.dateKey === point.dateKey;
              const ratio = maxAmount > 0 ? point.amount / maxAmount : 0;
              const barHeight = Math.max(8, Math.round(ratio * 108));

              return (
                <TouchableOpacity
                  key={point.dateKey}
                  style={styles.barCol}
                  activeOpacity={0.8}
                  onPress={() => setSelectedKey(point.dateKey)}
                >
                  <Text style={styles.barAmount} numberOfLines={1}>
                    {formatINR(point.amount)}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { height: barHeight },
                        isSelected && styles.barFillSelected,
                      ]}
                    />
                  </View>
                  <Text
                    style={[styles.barLabel, isSelected && styles.barLabelSelected]}
                    numberOfLines={1}
                  >
                    {point.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  emptyBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  emptyText: {
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  tooltipBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tooltipDate: {
    fontSize: 12.5,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  tooltipValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 8,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barAmount: {
    fontSize: 10,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  barTrack: {
    height: 112,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '62%',
    maxWidth: 26,
    borderRadius: 8,
    backgroundColor: '#FCA5A5',
  },
  barFillSelected: {
    backgroundColor: DELIVERY_THEME.primary,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  barLabelSelected: {
    color: DELIVERY_THEME.primary,
    fontWeight: '800',
  },
});
