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
import { COLORS, formatINR } from '@zisti/shared';
import { useAuthStore } from '../store/authStore';
import { useWalletStore } from '../store/walletStore';
import { useRewardsStore } from '../store/rewardsStore';

const DRAWER_WIDTH = Math.min(310, Math.round(Dimensions.get('window').width * 0.82));

interface Props {
  visible: boolean;
  onClose: () => void;
}

interface SidebarEntry {
  key: string;
  label: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  badge?: string;
}

export const AppSidebar: React.FC<Props> = ({ visible, onClose }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-40)).current;

  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';
  const wallet = useWalletStore(
    (s) => s.walletsByCustomer[customerId] ?? s.walletsByCustomer['cust-101']
  );
  const cards = useRewardsStore(
    (s) => s.cardsByCustomer[customerId] ?? s.cardsByCustomer['cust-101']
  );
  const currentCard =
    cards?.find((c) => c.status === 'LOCKED' || c.status === 'READY_TO_SCRATCH') ||
    cards?.[cards.length - 1];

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
    }, 120);
  };

  const packageEntries: SidebarEntry[] = [
    {
      key: 'monthly-lunch',
      label: 'Monthly Lunch Box',
      subtitle: '22 & 30-day fresh tiffin plans',
      icon: 'calendar-outline',
      route: '/packages/monthly-lunch',
    },
    {
      key: 'mini-party',
      label: 'Mini Party Box',
      subtitle: 'Kitty & gatherings (10–20)',
      icon: 'people-outline',
      route: '/packages/mini-party',
    },
    {
      key: 'meal-pass',
      label: 'Meal Pass',
      subtitle: `Wallet: ${formatINR(wallet?.totalBalance ?? 0)}`,
      icon: 'wallet-outline',
      route: '/meal-pass',
    },
    {
      key: 'school-office',
      label: 'School / Office Lunch Box',
      subtitle: 'Individual & group meal plans',
      icon: 'briefcase-outline',
      route: '/packages/school-office',
    },
    {
      key: 'sunday-zisti',
      label: 'Sunday with Zisti',
      subtitle: 'Family feast for 4 (3 meals)',
      icon: 'sunny-outline',
      route: '/packages/sunday-zisti',
      badge: '4 PAX',
    },
  ];

  const scratchBadge =
    !isAuthenticated || user?.isGuest
      ? 'LOCKED'
      : currentCard
      ? currentCard.status === 'READY_TO_SCRATCH'
        ? 'SCRATCH!'
        : `${currentCard.piecesUnlocked}/4`
      : '0/4';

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
          {/* Drawer Header */}
          <View style={[styles.drawerHeader, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
            <View style={styles.brandRow}>
              <View>
                <Text style={styles.brandTitle}>Zisti</Text>
                <Text style={styles.brandSub}>VERY TASTY!</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.userRow}>
              <Image
                source={{
                  uri:
                    user?.avatarUrl ||
                    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&q=80',
                }}
                style={styles.userAvatar}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user?.name || 'Rahul Sharma'}
                </Text>
                <Text style={styles.userPhone} numberOfLines={1}>
                  {user?.phone || '+91 98765 43210'}
                </Text>
              </View>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Food Packages Section */}
            <Text style={styles.sectionLabel}>FOOD PACKAGES & PASS</Text>
            <View style={styles.sectionGroup}>
              {packageEntries.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  style={styles.navItem}
                  activeOpacity={0.75}
                  onPress={() => navigateTo(item.route)}
                >
                  <View style={styles.navIconBox}>
                    <Ionicons name={item.icon} size={20} color={COLORS.primary} />
                  </View>
                  <View style={styles.navTextCol}>
                    <Text style={styles.navTitle}>{item.label}</Text>
                    {item.subtitle && <Text style={styles.navSub}>{item.subtitle}</Text>}
                  </View>
                  {item.badge ? (
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {/* Rewards Section */}
            <Text style={[styles.sectionLabel, { marginTop: 18 }]}>REWARDS</Text>
            <View style={styles.sectionGroup}>
              <TouchableOpacity
                style={styles.navItem}
                activeOpacity={0.75}
                onPress={() => navigateTo('/rewards')}
              >
                <View style={[styles.navIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="sparkles" size={20} color="#D97706" />
                </View>
                <View style={styles.navTextCol}>
                  <Text style={styles.navTitle}>Scratch & Win</Text>
                  <Text style={styles.navSub}>4 orders of ₹200+ = Reward</Text>
                </View>
                <View style={[styles.badgePill, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.badgeText, { color: '#B45309' }]}>{scratchBadge}</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Quick Links */}
            <Text style={[styles.sectionLabel, { marginTop: 18 }]}>ACCOUNT</Text>
            <View style={styles.sectionGroup}>
              <TouchableOpacity
                style={styles.navItem}
                activeOpacity={0.75}
                onPress={() => navigateTo('/(tabs)/orders')}
              >
                <View style={[styles.navIconBox, { backgroundColor: '#F3F4F6' }]}>
                  <Ionicons name="receipt-outline" size={19} color={COLORS.textPrimary} />
                </View>
                <View style={styles.navTextCol}>
                  <Text style={styles.navTitle}>My Orders</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                activeOpacity={0.75}
                onPress={() => navigateTo('/(tabs)/profile')}
              >
                <View style={[styles.navIconBox, { backgroundColor: '#F3F4F6' }]}>
                  <Ionicons name="person-outline" size={19} color={COLORS.textPrimary} />
                </View>
                <View style={styles.navTextCol}>
                  <Text style={styles.navTitle}>Profile & Settings</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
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
    backgroundColor: '#FFFFFF',
    height: '100%',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  drawerHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    fontStyle: 'italic',
  },
  brandSub: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFE4E6',
    letterSpacing: 2,
    marginTop: -3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.16)',
    padding: 10,
    borderRadius: 12,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  userName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userPhone: {
    fontSize: 11.5,
    color: '#FFE4E6',
    marginTop: 1,
  },
  scrollBody: {
    padding: 16,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionGroup: {
    gap: 6,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  navIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  navTextCol: {
    flex: 1,
    paddingRight: 6,
  },
  navTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  navSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  badgePill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
