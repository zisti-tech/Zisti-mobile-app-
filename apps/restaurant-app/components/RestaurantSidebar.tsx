import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  Image,
  Animated,
  Dimensions,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import { useRestaurantStore } from '../store/restaurantStore';
import { StatusBadge } from './ui/StatusBadge';

const DRAWER_WIDTH = Math.min(300, Math.round(Dimensions.get('window').width * 0.8));

interface Props {
  visible: boolean;
  onClose: () => void;
  activeKey?: string;
}

interface NavEntry {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  badge?: string;
}

export const RestaurantSidebar: React.FC<Props> = ({ visible, onClose, activeKey }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-40)).current;

  const partner = useRestaurantStore((s) => s.partner);
  const orders = useRestaurantStore((s) => s.orders);
  const incomingCount = orders.filter((o) => o.stage === 'INCOMING').length;

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(-40);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  const navigateTo = (route: string) => {
    onClose();
    setTimeout(() => {
      router.push(route as any);
    }, 100);
  };

  const navItems: NavEntry[] = [
    { key: 'dashboard', label: 'Dashboard', icon: 'grid-outline', route: '/(tabs)' },
    {
      key: 'orders',
      label: 'Orders',
      icon: 'receipt-outline',
      route: '/(tabs)/orders',
      badge: incomingCount > 0 ? `${incomingCount} New` : undefined,
    },
    { key: 'menu', label: 'Menu Management', icon: 'restaurant-outline', route: '/(tabs)/menu' },
    { key: 'availability', label: 'Availability', icon: 'time-outline', route: '/availability' },
    { key: 'analytics', label: 'Analytics', icon: 'bar-chart-outline', route: '/analytics' },
    { key: 'payouts', label: 'Payouts', icon: 'wallet-outline', route: '/payouts' },
    { key: 'reviews', label: 'Reviews', icon: 'star-outline', route: '/reviews' },
    { key: 'settings', label: 'Settings', icon: 'settings-outline', route: '/settings' },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              transform: [{ translateX: slideAnim }],
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.drawerHeader, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
            <View style={styles.brandRow}>
              <View>
                <Text style={styles.brandTitle}>Zisti</Text>
                <Text style={styles.brandSub}>RESTAURANT PARTNER</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.outletCard}>
              <Image source={{ uri: partner.avatarUrl }} style={styles.avatar} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.outletName} numberOfLines={1}>
                  {partner.name}
                </Text>
                <Text style={styles.outletId}>
                  ID: {partner.id} • {partner.isOnline ? 'Online' : 'Offline'}
                </Text>
              </View>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {navItems.map((item) => {
              const isActive = activeKey === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.navItem, isActive && styles.navItemActive]}
                  activeOpacity={0.78}
                  onPress={() => navigateTo(item.route)}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={
                      isActive
                        ? RESTAURANT_COLORS.accent
                        : RESTAURANT_COLORS.textSecondary
                    }
                    style={{ marginRight: 12 }}
                  />
                  <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                    {item.label}
                  </Text>
                  {item.badge ? (
                    <StatusBadge label={item.badge} tone="accent" />
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={RESTAURANT_COLORS.textMuted}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  drawer: {
    backgroundColor: RESTAURANT_COLORS.surface,
    height: '100%',
    zIndex: 10,
    elevation: 10,
  },
  drawerHeader: {
    backgroundColor: RESTAURANT_COLORS.accent,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingBottom: RESTAURANT_SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: RESTAURANT_COLORS.white,
    fontStyle: 'italic',
  },
  brandSub: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFE4E6',
    letterSpacing: 1.5,
    marginTop: -2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.16)',
    padding: 10,
    borderRadius: RESTAURANT_RADII.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: RESTAURANT_COLORS.white,
  },
  outletName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.white,
  },
  outletId: {
    fontSize: 11.5,
    color: '#FFE4E6',
    marginTop: 1,
  },
  scrollBody: {
    padding: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.xs,
  },
  navItem: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  navItemActive: {
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    borderColor: RESTAURANT_COLORS.accentBorder,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  navLabelActive: {
    color: RESTAURANT_COLORS.accent,
    fontWeight: '800',
  },
});
