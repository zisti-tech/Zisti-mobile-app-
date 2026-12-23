import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, RestaurantPartnerOrder } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../theme/tokens';
import {
  getStageBadgeMeta,
  isUrgentOrder,
} from '../utils/dashboardOrdersHelpers';
import { MOTION_DURATIONS, useReducedMotion } from '../utils/motion';
import { VegBadge } from './VegBadge';
import {
  Card,
  Divider,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from './ui';

interface OrderCardProps {
  order: RestaurantPartnerOrder;
  isProcessing?: boolean;
  onAccept?: (orderId: string) => void;
  onReject?: (order: RestaurantPartnerOrder) => void;
  onAdvanceStage?: (orderId: string) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  isProcessing = false,
  onAccept,
  onReject,
  onAdvanceStage,
}) => {
  const reducedMotion = useReducedMotion();
  const hasAnimated = useRef(false);
  const fadeAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const slideAnim = useRef(new Animated.Value(reducedMotion ? 0 : 8)).current;

  useEffect(() => {
    if (reducedMotion || hasAnimated.current) {
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
      return;
    }
    hasAnimated.current = true;
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: MOTION_DURATIONS.normal,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: MOTION_DURATIONS.normal,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, reducedMotion]);

  const stageMeta = getStageBadgeMeta(order.stage);
  const urgent = isUrgentOrder(order);
  const itemCount = order.items.reduce((acc, it) => acc + it.quantity, 0);

  return (
    <Animated.View
      style={{
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
      }}
    >
      <Card style={[styles.card, urgent && styles.urgentCard]}>
        {/* Header Row */}
        <View style={styles.topRow}>
          <View style={styles.idCol}>
            <View style={styles.idRow}>
              <Text style={styles.orderId}>#{order.id}</Text>
              <StatusBadge label={stageMeta.label} tone={stageMeta.tone} />
              {urgent ? <StatusBadge label="Urgent" tone="error" /> : null}
            </View>
            <Text style={styles.metaText}>
              {order.placedAt} • {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </Text>
          </View>

          <View style={styles.amountCol}>
            <Text style={styles.amountText}>{formatINR(order.amount)}</Text>
            <StatusBadge
              label={order.paymentType === 'ONLINE_PAID' ? 'Paid Online' : 'COD'}
              tone={order.paymentType === 'ONLINE_PAID' ? 'success' : 'warning'}
            />
          </View>
        </View>

        {/* Customer & Timing Row */}
        <View style={styles.customerRow}>
          <View style={styles.customerLeft}>
            <Ionicons
              name="person-outline"
              size={15}
              color={RESTAURANT_COLORS.textSecondary}
            />
            <Text style={styles.customerName} numberOfLines={1}>
              {order.customerName}
            </Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.areaText} numberOfLines={1}>
              {order.deliveryArea}
            </Text>
          </View>

          {order.stage === 'INCOMING' && order.timerRemaining ? (
            <View style={styles.timerPill}>
              <Ionicons
                name="time-outline"
                size={13}
                color={RESTAURANT_COLORS.accent}
              />
              <Text style={styles.timerText}>{order.timerRemaining}</Text>
            </View>
          ) : order.stage === 'PREPARING' ? (
            <View style={styles.prepPill}>
              <Ionicons
                name="flame-outline"
                size={13}
                color={RESTAURANT_COLORS.warning}
              />
              <Text style={styles.prepText}>{order.prepMinutes}m prep</Text>
            </View>
          ) : null}
        </View>

        {order.riderName ? (
          <View style={styles.riderRow}>
            <Ionicons
              name="bicycle-outline"
              size={15}
              color={RESTAURANT_COLORS.textSecondary}
            />
            <Text style={styles.riderText}>Rider: {order.riderName}</Text>
          </View>
        ) : null}

        <Divider verticalMargin={12} />

        {/* Itemized List */}
        <View style={styles.itemsList}>
          {order.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <VegBadge isVeg={item.isVeg} size={13} />
              <Text style={styles.itemName} numberOfLines={1}>
                {item.quantity} × {item.name}
              </Text>
              <Text style={styles.itemPrice}>
                {formatINR(item.price * item.quantity)}
              </Text>
            </View>
          ))}
        </View>

        {order.cookingNotes ? (
          <View style={styles.noteBox}>
            <Ionicons
              name="document-text-outline"
              size={14}
              color={RESTAURANT_COLORS.warning}
            />
            <Text style={styles.noteText}>Note: {order.cookingNotes}</Text>
          </View>
        ) : null}

        {order.rejectionReason ? (
          <View style={styles.reasonBox}>
            <Ionicons
              name="close-circle-outline"
              size={14}
              color={RESTAURANT_COLORS.error}
            />
            <Text style={styles.reasonText}>
              Rejected: {order.rejectionReason}
            </Text>
          </View>
        ) : null}

        {/* Stage Actions */}
        {order.stage === 'INCOMING' && onAccept && onReject ? (
          <View style={styles.actionRow}>
            <SecondaryButton
              label="Reject"
              onPress={() => onReject(order)}
              disabled={isProcessing}
              style={styles.rejectBtn}
            />
            <PrimaryButton
              label="Accept Order"
              onPress={() => onAccept(order.id)}
              loading={isProcessing}
              disabled={isProcessing}
              style={styles.acceptBtn}
            />
          </View>
        ) : null}

        {order.stage === 'PREPARING' && onAdvanceStage ? (
          <PrimaryButton
            label="Mark Ready for Pickup"
            onPress={() => onAdvanceStage(order.id)}
            loading={isProcessing}
            disabled={isProcessing}
            style={styles.fullActionBtn}
          />
        ) : null}

        {order.stage === 'READY_FOR_PICKUP' && onAdvanceStage ? (
          <PrimaryButton
            label="Handed Over to Rider"
            onPress={() => onAdvanceStage(order.id)}
            loading={isProcessing}
            disabled={isProcessing}
            style={styles.fullActionBtn}
          />
        ) : null}
      </Card>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: RESTAURANT_SPACING.md,
  },
  urgentCard: {
    borderLeftWidth: 4,
    borderLeftColor: RESTAURANT_COLORS.accent,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: RESTAURANT_SPACING.sm,
  },
  idCol: {
    flex: 1,
    gap: 4,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  orderId: {
    fontSize: 16,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  metaText: {
    ...RESTAURANT_TYPOGRAPHY.caption,
  },
  amountCol: {
    alignItems: 'flex-end',
    gap: 5,
  },
  amountText: {
    fontSize: 17,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: RESTAURANT_SPACING.sm,
    gap: RESTAURANT_SPACING.xs,
  },
  customerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  customerName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  dot: {
    color: RESTAURANT_COLORS.textMuted,
  },
  areaText: {
    flex: 1,
    fontSize: 13,
    color: RESTAURANT_COLORS.textSecondary,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RESTAURANT_RADII.sm,
  },
  timerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.accent,
  },
  prepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: RESTAURANT_COLORS.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RESTAURANT_RADII.sm,
  },
  prepText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.warning,
  },
  riderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  riderText: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    fontSize: 12.5,
  },
  itemsList: {
    gap: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textPrimary,
  },
  itemPrice: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: RESTAURANT_SPACING.sm,
    backgroundColor: RESTAURANT_COLORS.warningSoft,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.warningBorder,
    borderRadius: RESTAURANT_RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textPrimary,
  },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: RESTAURANT_SPACING.sm,
    backgroundColor: RESTAURANT_COLORS.errorSoft,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.errorBorder,
    borderRadius: RESTAURANT_RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  reasonText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: RESTAURANT_SPACING.md,
  },
  rejectBtn: {
    flex: 1,
    borderColor: RESTAURANT_COLORS.errorBorder,
  },
  acceptBtn: {
    flex: 1.4,
  },
  fullActionBtn: {
    marginTop: RESTAURANT_SPACING.md,
  },
});
