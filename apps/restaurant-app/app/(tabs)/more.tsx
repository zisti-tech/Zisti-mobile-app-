import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatINR } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../../theme/tokens';
import { Card, ScreenContainer, SectionHeader } from '../../components/ui';
import { RestaurantHeader } from '../../components/RestaurantHeader';
import { RestaurantSidebar } from '../../components/RestaurantSidebar';
import { useRestaurantStore } from '../../store/restaurantStore';

export default function MoreOperationsScreen() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const partner = useRestaurantStore((s) => s.partner);
  const analytics = useRestaurantStore((s) => s.analytics);
  const payouts = useRestaurantStore((s) => s.payouts);
  const reviews = useRestaurantStore((s) => s.reviews);

  const entries = [
    {
      title: 'Availability & Kitchen Hours',
      sub: `${partner.isOnline ? 'Online' : 'Offline'} • ${partner.openingHours} – ${partner.closingHours}`,
      icon: 'time-outline' as const,
      color: RESTAURANT_COLORS.success,
      bg: RESTAURANT_COLORS.successSoft,
      route: '/availability',
    },
    {
      title: 'Analytics & Revenue',
      sub: `This Week: ${formatINR(analytics.weekRevenue)} • Avg Prep ${analytics.avgPrepMins}m`,
      icon: 'bar-chart-outline' as const,
      color: RESTAURANT_COLORS.textPrimary,
      bg: RESTAURANT_COLORS.surfaceMuted,
      route: '/analytics',
    },
    {
      title: 'Payouts & Settlements',
      sub: `Next Payout: ${formatINR(payouts[0]?.netPayout || 0)} (${payouts[0]?.status || 'SCHEDULED'})`,
      icon: 'wallet-outline' as const,
      color: RESTAURANT_COLORS.warning,
      bg: RESTAURANT_COLORS.warningSoft,
      route: '/payouts',
    },
    {
      title: 'Customer Reviews',
      sub: `${partner.rating} ★ (${partner.ratingCount}) • ${reviews.length} recent reviews`,
      icon: 'star-outline' as const,
      color: RESTAURANT_COLORS.accent,
      bg: RESTAURANT_COLORS.accentSoft,
      route: '/reviews',
    },
    {
      title: 'Profile & Restaurant Settings',
      sub: 'Outlet profile, order alerts, auto-accept & sign out',
      icon: 'settings-outline' as const,
      color: RESTAURANT_COLORS.textSecondary,
      bg: RESTAURANT_COLORS.surfaceMuted,
      route: '/settings',
    },
  ];

  return (
    <ScreenContainer>
      <StatusBar style="dark" />
      <RestaurantHeader
        onOpenMenu={() => setSidebarOpen(true)}
        subtitle="Operations & Reports"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Today&apos;s Sales</Text>
            <Text style={styles.summaryVal}>
              {formatINR(analytics.todayRevenue)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Outlet Rating</Text>
            <Text style={styles.summaryVal}>{partner.rating} ★</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Prep Time</Text>
            <Text style={styles.summaryVal}>{partner.prepTimeMins}m</Text>
          </View>
        </Card>

        <SectionHeader title="Restaurant Portal Tools" />
        <Card padded={false}>
          {entries.map((item, idx) => (
            <TouchableOpacity
              key={item.route}
              style={[
                styles.row,
                idx === entries.length - 1 && styles.rowLast,
              ]}
              activeOpacity={0.75}
              onPress={() => router.push(item.route as any)}
            >
              <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={RESTAURANT_TYPOGRAPHY.caption}>{item.sub}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={RESTAURANT_COLORS.textMuted}
              />
            </TouchableOpacity>
          ))}
        </Card>

        <View style={{ height: 24 }} />
      </ScrollView>

      <RestaurantSidebar
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: RESTAURANT_COLORS.accent,
    borderColor: RESTAURANT_COLORS.accent,
    padding: RESTAURANT_SPACING.md,
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#FFE4E6',
    fontWeight: '700',
  },
  summaryVal: {
    fontSize: 18,
    color: RESTAURANT_COLORS.white,
    fontWeight: '800',
    marginTop: 4,
  },
  row: {
    minHeight: TOUCH_TARGET_MIN + 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: RESTAURANT_SPACING.sm,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: RESTAURANT_RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
});
