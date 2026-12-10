import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  badge?: string;
  onPress: () => void;
  isDestructive?: boolean;
}

const MenuItemRow: React.FC<MenuItemProps> = ({
  icon,
  title,
  badge,
  onPress,
  isDestructive,
}) => (
  <TouchableOpacity
    style={styles.menuRow}
    activeOpacity={0.7}
    onPress={onPress}
  >
    <View style={styles.menuRowLeft}>
      <View
        style={[
          styles.iconBox,
          isDestructive && { backgroundColor: '#FEE2E2' },
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isDestructive ? COLORS.primary : COLORS.textPrimary}
        />
      </View>
      <Text
        style={[
          styles.menuTitle,
          isDestructive && { color: COLORS.primary },
        ]}
      >
        {title}
      </Text>
    </View>

    <View style={styles.menuRowRight}>
      {badge && <Text style={styles.badgeText}>{badge}</Text>}
      <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
    </View>
  </TouchableOpacity>
);

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();

  const isGuest = !isAuthenticated || user?.isGuest;

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => {
          logout();
          router.replace('/');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile & More</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* User Profile Hero Card or Guest Login Card */}
        {!isGuest && user ? (
          <TouchableOpacity
            style={styles.profileCard}
            activeOpacity={0.9}
            onPress={() => router.push('/edit-profile')}
          >
            <Image
              source={{
                uri: user.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80',
              }}
              style={styles.avatar}
            />
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
              <Text style={styles.userPhone}>{user.phone}</Text>
            </View>
            <View style={styles.editBtn}>
              <Ionicons name="create-outline" size={20} color={COLORS.primary} />
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.guestCard}>
            <View style={styles.guestIconCircle}>
              <Ionicons name="person-circle-outline" size={44} color={COLORS.primary} />
            </View>
            <Text style={styles.guestTitle}>Welcome to Zisti!</Text>
            <Text style={styles.guestSubtitle}>
              Sign up or log in to manage your orders, saved addresses & exclusive offers.
            </Text>
            <View style={styles.guestBtnRow}>
              <TouchableOpacity
                style={styles.guestLoginBtn}
                activeOpacity={0.88}
                onPress={() => router.push('/(auth)/login')}
              >
                <Text style={styles.guestLoginBtnText}>Log In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.guestSignUpBtn}
                activeOpacity={0.88}
                onPress={() => router.push('/(auth)/signup')}
              >
                <Text style={styles.guestSignUpBtnText}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Menu Items List */}
        <View style={styles.menuCard}>
          {!isGuest && (
            <MenuItemRow
              icon="person-outline"
              title="Edit Profile"
              onPress={() => router.push('/edit-profile')}
            />
          )}
          <MenuItemRow
            icon="receipt-outline"
            title="My Orders"
            onPress={() => router.push('/(tabs)/orders')}
          />
          <MenuItemRow
            icon="location-outline"
            title="Addresses"
            badge="1 Saved"
            onPress={() => Alert.alert('Addresses', '123, 4th Cross, HSR Layout, Bangalore')}
          />
          <MenuItemRow
            icon="card-outline"
            title="Payment Methods"
            badge="UPI & Cards"
            onPress={() => Alert.alert('Payment Methods', 'Manage UPI & saved cards')}
          />
          <MenuItemRow
            icon="wallet-outline"
            title="Zisti Wallet"
            badge="₹0"
            onPress={() => Alert.alert('Zisti Wallet', 'Wallet Balance: ₹0')}
          />
          <MenuItemRow
            icon="gift-outline"
            title="Offers & Rewards"
            badge="2 Available"
            onPress={() => Alert.alert('Offers', 'ZISTI50, SAVE100 available!')}
          />
          <MenuItemRow
            icon="help-circle-outline"
            title="Help & Support"
            onPress={() => Alert.alert('Help & Support', 'Connecting to 24/7 Zisti Support chat...')}
          />
          <MenuItemRow
            icon="settings-outline"
            title="Settings"
            onPress={() => Alert.alert('Settings', 'App preferences & notifications')}
          />
          {!isGuest && (
            <MenuItemRow
              icon="log-out-outline"
              title="Log Out"
              onPress={handleLogout}
              isDestructive
            />
          )}
        </View>

        <Text style={styles.versionText}>Zisti App v1.0.0 • Made with ❤️</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  userInfo: {
    flex: 1,
    marginLeft: 14,
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  userPhone: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  editBtn: {
    padding: 8,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
    marginRight: 6,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 10,
  },
  guestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  guestIconCircle: {
    marginBottom: 8,
  },
  guestTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  guestSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  guestBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    width: '100%',
  },
  guestLoginBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  guestLoginBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  guestSignUpBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  guestSignUpBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
