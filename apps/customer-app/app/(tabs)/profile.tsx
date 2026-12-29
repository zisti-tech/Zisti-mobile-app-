import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';
import { useWalletStore } from '../../store/walletStore';
import { useRewardsStore } from '../../store/rewardsStore';
import { useAddressStore } from '../../store/addressStore';
import { validateDeliveryAddress } from '../../utils/cartCheckoutValidation';
import {
  getCustomerInitials,
  getSavedAddressBadge,
  resolveLegalDocumentUrl,
} from '../../utils/profileHelpers';
import { profileService } from '../../services/profileService';
import { getCustomerApiUrl } from '../../utils/apiConfig';
import { MIN_PASSWORD_LENGTH } from '../../utils/authValidation';

type FeatherIconName = React.ComponentProps<typeof Feather>['name'];

interface MenuItemProps {
  icon: FeatherIconName;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeHighlight?: boolean;
  onPress: () => void;
  isDestructive?: boolean;
  isLast?: boolean;
}

const MenuItemRow: React.FC<MenuItemProps> = ({
  icon,
  title,
  subtitle,
  badge,
  badgeHighlight,
  onPress,
  isDestructive,
  isLast,
}) => (
  <TouchableOpacity
    style={[styles.menuRow, isLast && styles.menuRowLast]}
    activeOpacity={0.7}
    onPress={onPress}
  >
    <View style={styles.menuRowLeft}>
      <View
        style={[
          styles.iconBox,
          isDestructive && styles.iconBoxDestructive,
        ]}
      >
        <Feather
          name={icon}
          size={17}
          color={isDestructive ? COLORS.primary : '#374151'}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.menuTitle,
            isDestructive && { color: COLORS.primary },
          ]}
        >
          {title}
        </Text>
        {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
      </View>
    </View>

    <View style={styles.menuRowRight}>
      {badge ? (
        <View
          style={[
            styles.badgePill,
            badgeHighlight && styles.badgePillHighlight,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              badgeHighlight && styles.badgeTextHighlight,
            ]}
          >
            {badge}
          </Text>
        </View>
      ) : null}
      <Feather name="chevron-right" size={16} color="#9CA3AF" />
    </View>
  </TouchableOpacity>
);

type ActiveModalType =
  | null
  | 'ADDRESSES'
  | 'PAYMENT_METHODS'
  | 'SETTINGS'
  | 'SUPPORT'
  | 'PRIVACY'
  | 'TERMS';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout, updateProfile, changePassword } = useAuthStore();

  const isGuest = !isAuthenticated || Boolean(user?.isGuest);
  const customerId = !isGuest && user?.id ? user.id : null;

  const wallet = useWalletStore((s) =>
    customerId ? s.walletsByCustomer[customerId] : undefined
  );
  const cards = useRewardsStore((s) =>
    customerId ? s.cardsByCustomer[customerId] : undefined
  );
  const rewardCodesMap = useRewardsStore((s) => s.rewardCodes);

  const currentCard =
    cards?.find((c) => c.status === 'LOCKED' || c.status === 'READY_TO_SCRATCH') ||
    cards?.[cards.length - 1];
  const activeRewardsCount = customerId
    ? Object.values(rewardCodesMap).filter(
        (rc) => rc.customerId === customerId && rc.status === 'ACTIVE'
      ).length
    : 0;

  const { addresses, selectedAddressId, selectAddress, saveAddress } = useAddressStore();

  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [orderUpdatesEnabled, setOrderUpdatesEnabled] = useState(true);
  const [promoAlertsEnabled, setPromoAlertsEnabled] = useState(true);

  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPincode, setAddrPincode] = useState('');
  const [addrPhone, setAddrPhone] = useState(user?.phone || '');
  const [addrError, setAddrError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleUpdatePassword = async () => {
    if (isUpdatingPassword) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await changePassword(newPassword);
      if (!res.ok) {
        setPasswordError(res.message || 'Unable to update password right now.');
        return;
      }
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess(res.message || 'Password updated successfully.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const loadRemoteProfile = useCallback(async () => {
    if (isGuest || !getCustomerApiUrl()) return;
    setProfileError(null);
    const res = await profileService.fetchProfile();
    if (res.ok) {
      updateProfile(res.data);
    } else {
      setProfileError(res.message);
    }
  }, [isGuest, updateProfile]);

  useEffect(() => {
    void loadRemoteProfile();
  }, [loadRemoteProfile]);

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of your Zisti account?', [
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

  const handleOpenLegal = async (kind: 'privacy' | 'terms') => {
    const url = resolveLegalDocumentUrl(kind);
    if (url) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // Fallback to in-app modal if browser launch fails
      }
    }
    setActiveModal(kind === 'privacy' ? 'PRIVACY' : 'TERMS');
  };

  const handleSaveAddress = () => {
    const validation = validateDeliveryAddress({
      label: addrLabel,
      addressLine: addrLine,
      city: addrCity,
      pincode: addrPincode,
      contactPhone: addrPhone,
    });
    if (!validation.valid) {
      setAddrError(validation.errors[0]);
      return;
    }
    saveAddress({
      label: addrLabel,
      addressLine: addrLine.trim(),
      city: addrCity.trim(),
      pincode: addrPincode.trim(),
      contactPhone: addrPhone.trim(),
    });
    setAddrLine('');
    setAddrCity('');
    setAddrPincode('');
    setAddrError(null);
  };

  const isPaymentsGatewayConfigured = Boolean(
    (process.env.EXPO_PUBLIC_PAYMENTS_API_URL || '').trim()
  );

  const walletBadge =
    !isGuest && wallet ? formatINR(wallet.totalBalance) : undefined;
  const rewardsBadge = isGuest
    ? undefined
    : activeRewardsCount > 0
    ? `${activeRewardsCount} Active`
    : currentCard
    ? `${currentCard.piecesUnlocked}/4`
    : undefined;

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
        {profileError ? (
          <View
            style={{
              backgroundColor: '#FEF2F2',
              borderRadius: 12,
              padding: 12,
              borderWidth: 1,
              borderColor: '#FECACA',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ flex: 1, fontSize: 12.5, color: '#991B1B', paddingRight: 8 }}>
              {profileError}
            </Text>
            <TouchableOpacity onPress={loadRemoteProfile}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: COLORS.primary }}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Profile Header Card */}
        {!isGuest && user ? (
          <View style={styles.profileCard}>
            <View style={styles.profileTopRow}>
              {user.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={styles.initialsCircle}>
                  <Text style={styles.initialsText}>
                    {getCustomerInitials(user.name)}
                  </Text>
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user.name || 'Zisti Customer'}
                </Text>
                {user.phone ? (
                  <Text style={styles.userPhone}>+91 {user.phone}</Text>
                ) : null}
                {user.email ? (
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                ) : null}
              </View>
            </View>

            <TouchableOpacity
              style={styles.editProfileBtn}
              activeOpacity={0.8}
              onPress={() => router.push('/edit-profile')}
            >
              <Feather name="edit-2" size={14} color={COLORS.primary} />
              <Text style={styles.editProfileBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.guestCard}>
            <View style={styles.guestIconCircle}>
              <Feather name="user" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.guestTitle}>Welcome to Zisti</Text>
            <Text style={styles.guestSubtitle}>
              Sign in to manage your orders, saved addresses, Meal Pass wallet, and Scratch & Win rewards.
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

        {/* Section 1: MY ACCOUNT */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>MY ACCOUNT</Text>
          <View style={styles.menuCard}>
            <MenuItemRow
              icon="shopping-bag"
              title="My Orders"
              subtitle="Track active & past orders"
              onPress={() => router.push('/(tabs)/orders')}
            />
            <MenuItemRow
              icon="map-pin"
              title="Saved Addresses"
              subtitle="Manage delivery locations"
              badge={getSavedAddressBadge(addresses.length)}
              onPress={() => setActiveModal('ADDRESSES')}
              isLast
            />
          </View>
        </View>

        {/* Section 2: PAYMENTS & REWARDS */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>PAYMENTS & REWARDS</Text>
          <View style={styles.menuCard}>
            <MenuItemRow
              icon="credit-card"
              title="Payment Methods"
              subtitle={
                isPaymentsGatewayConfigured
                  ? 'UPI, Cards, COD & Wallet'
                  : 'COD & Meal Pass Wallet'
              }
              onPress={() => setActiveModal('PAYMENT_METHODS')}
            />
            <MenuItemRow
              icon="briefcase"
              title="Zisti Wallet / Meal Pass"
              subtitle="Manage your Zisti wallet balance & history"
              badge={walletBadge}
              badgeHighlight={Boolean(walletBadge)}
              onPress={() => router.push('/meal-pass')}
            />
            <MenuItemRow
              icon="award"
              title="Scratch & Win Rewards"
              subtitle="Unlock a reward every 4 orders"
              badge={rewardsBadge}
              badgeHighlight={activeRewardsCount > 0}
              onPress={() => router.push('/rewards')}
            />
            <MenuItemRow
              icon="tag"
              title="Offers & My Coupons"
              subtitle="View unlocked coupon codes"
              onPress={() => router.push('/rewards')}
              isLast
            />
          </View>
        </View>

        {/* Section 3: ZISTI EXPERIENCES */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>ZISTI EXPERIENCES</Text>
          <View style={styles.menuCard}>
            <MenuItemRow
              icon="calendar"
              title="Monthly Lunch Box"
              subtitle="Daily home-style meal subscriptions"
              badge="Save 20%"
              badgeHighlight
              onPress={() => router.push('/packages/monthly-lunch')}
            />
            <MenuItemRow
              icon="users"
              title="Mini Party Box"
              subtitle="Curated platters for 10–20 guests"
              badge="10–20 Pax"
              onPress={() => router.push('/packages/mini-party')}
            />
            <MenuItemRow
              icon="package"
              title="School / Office Lunch Box"
              subtitle="Individual & group tiffin plans"
              onPress={() => router.push('/packages/school-office')}
            />
            <MenuItemRow
              icon="sun"
              title="Sunday with Zisti"
              subtitle="Family feast for 4 (Breakfast, Lunch & Dinner)"
              badge="4 Pax"
              onPress={() => router.push('/packages/sunday-zisti')}
              isLast
            />
          </View>
        </View>

        {/* Section 4: SUPPORT & SETTINGS */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>SUPPORT & SETTINGS</Text>
          <View style={styles.menuCard}>
            <MenuItemRow
              icon="help-circle"
              title="Help & Support"
              subtitle="Order assistance & FAQs"
              onPress={() => setActiveModal('SUPPORT')}
            />
            <MenuItemRow
              icon="settings"
              title="Settings"
              subtitle="Notifications & app preferences"
              onPress={() => setActiveModal('SETTINGS')}
            />
            <MenuItemRow
              icon="shield"
              title="Privacy Policy"
              onPress={() => void handleOpenLegal('privacy')}
            />
            <MenuItemRow
              icon="file-text"
              title="Terms & Conditions"
              onPress={() => void handleOpenLegal('terms')}
              isLast={isGuest}
            />
            {!isGuest && (
              <MenuItemRow
                icon="log-out"
                title="Log Out"
                onPress={handleLogout}
                isDestructive
                isLast
              />
            )}
          </View>
        </View>

        <Text style={styles.versionText}>Zisti Customer App v1.0.0</Text>
        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Modals for Saved Addresses, Payment Methods, Settings, Support, Privacy & Terms */}
      <Modal
        visible={activeModal !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeModal === 'ADDRESSES'
                  ? 'Saved Addresses'
                  : activeModal === 'PAYMENT_METHODS'
                  ? 'Payment Methods'
                  : activeModal === 'SETTINGS'
                  ? 'Settings'
                  : activeModal === 'SUPPORT'
                  ? 'Help & Support'
                  : activeModal === 'PRIVACY'
                  ? 'Privacy Policy'
                  : 'Terms & Conditions'}
              </Text>
              <TouchableOpacity
                onPress={() => setActiveModal(null)}
                style={styles.modalCloseBtn}
              >
                <Feather name="x" size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {activeModal === 'ADDRESSES' && (
                <View style={styles.modalBody}>
                  {addresses.length === 0 ? (
                    <Text style={styles.modalEmptyText}>
                      No saved addresses yet. Add a delivery address below.
                    </Text>
                  ) : (
                    addresses.map((addr) => {
                      const isSelected = addr.id === selectedAddressId;
                      return (
                        <TouchableOpacity
                          key={addr.id}
                          style={[
                            styles.addrItemCard,
                            isSelected && styles.addrItemCardActive,
                          ]}
                          onPress={() => selectAddress(addr.id)}
                        >
                          <View style={styles.addrItemHeader}>
                            <Text style={styles.addrItemLabel}>{addr.label}</Text>
                            {isSelected && (
                              <Text style={styles.addrSelectedTag}>Selected</Text>
                            )}
                          </View>
                          <Text style={styles.addrItemText}>
                            {addr.addressLine}, {addr.city} - {addr.pincode}
                          </Text>
                          <Text style={styles.addrItemPhone}>
                            Phone: +91 {addr.contactPhone}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  )}

                  <Text style={styles.modalSubheading}>Add New Address</Text>
                  <View style={styles.labelChipRow}>
                    {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                      <TouchableOpacity
                        key={lbl}
                        style={[
                          styles.labelChip,
                          addrLabel === lbl && styles.labelChipActive,
                        ]}
                        onPress={() => setAddrLabel(lbl)}
                      >
                        <Text
                          style={[
                            styles.labelChipText,
                            addrLabel === lbl && styles.labelChipTextActive,
                          ]}
                        >
                          {lbl}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TextInput
                    style={styles.modalInput}
                    placeholder="Flat / House No., Street / Area"
                    value={addrLine}
                    onChangeText={setAddrLine}
                    placeholderTextColor="#9CA3AF"
                  />
                  <View style={styles.modalInputRow}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="City"
                      value={addrCity}
                      onChangeText={setAddrCity}
                      placeholderTextColor="#9CA3AF"
                    />
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="6-digit PIN"
                      keyboardType="number-pad"
                      maxLength={6}
                      value={addrPincode}
                      onChangeText={setAddrPincode}
                      placeholderTextColor="#9CA3AF"
                    />
                  </View>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="10-digit Contact Mobile"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={addrPhone}
                    onChangeText={setAddrPhone}
                    placeholderTextColor="#9CA3AF"
                  />
                  {addrError ? <Text style={styles.modalErrorText}>{addrError}</Text> : null}
                  <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleSaveAddress}>
                    <Text style={styles.modalPrimaryBtnText}>Save Address</Text>
                  </TouchableOpacity>
                </View>
              )}

              {activeModal === 'PAYMENT_METHODS' && (
                <View style={styles.modalBody}>
                  <View style={styles.paymentInfoItem}>
                    <Feather name="briefcase" size={18} color={COLORS.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.paymentInfoTitle}>Zisti Meal Pass Wallet</Text>
                      <Text style={styles.paymentInfoSub}>
                        {!isGuest && wallet
                          ? `Available balance: ${formatINR(wallet.totalBalance)}`
                          : 'Sign in to view and top up your Meal Pass balance.'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.paymentInfoItem}>
                    <Feather name="dollar-sign" size={18} color={COLORS.success} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.paymentInfoTitle}>Cash on Delivery (COD)</Text>
                      <Text style={styles.paymentInfoSub}>
                        Pay with cash or UPI at the doorstep upon delivery.
                      </Text>
                    </View>
                  </View>
                  <View style={styles.paymentInfoItem}>
                    <Feather name="credit-card" size={18} color="#6B7280" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.paymentInfoTitle}>Online UPI & Cards</Text>
                      <Text style={styles.paymentInfoSub}>
                        {isPaymentsGatewayConfigured
                          ? 'Online UPI and card checkout is enabled.'
                          : 'Online payment gateway integration is pending backend setup.'}
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {activeModal === 'SETTINGS' && (
                <View style={styles.modalBody}>
                  <View style={styles.settingRow}>
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text style={styles.settingTitle}>Order Status Updates</Text>
                      <Text style={styles.settingSub}>
                        Alerts for confirmation, preparation, and delivery
                      </Text>
                    </View>
                    <Switch
                      value={orderUpdatesEnabled}
                      onValueChange={setOrderUpdatesEnabled}
                      trackColor={{ false: '#D1D5DB', true: '#FCA5A5' }}
                      thumbColor={orderUpdatesEnabled ? COLORS.primary : '#F3F4F6'}
                    />
                  </View>
                  <View style={styles.settingRow}>
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text style={styles.settingTitle}>Offers & Rewards Alerts</Text>
                      <Text style={styles.settingSub}>
                        Notifications for Scratch & Win unlocks and exclusive offers
                      </Text>
                    </View>
                    <Switch
                      value={promoAlertsEnabled}
                      onValueChange={setPromoAlertsEnabled}
                      trackColor={{ false: '#D1D5DB', true: '#FCA5A5' }}
                      thumbColor={promoAlertsEnabled ? COLORS.primary : '#F3F4F6'}
                    />
                  </View>

                  <View style={styles.passwordSection}>
                    <Text style={styles.modalSubheading}>Update Password</Text>
                    {isGuest ? (
                      <Text style={styles.settingSub}>
                        Sign in with your Zisti account to change your password.
                      </Text>
                    ) : (
                      <>
                        <View style={styles.passwordFieldRow}>
                          <TextInput
                            style={styles.passwordFieldInput}
                            placeholder={`New Password (min ${MIN_PASSWORD_LENGTH} chars)`}
                            placeholderTextColor={COLORS.textMuted}
                            secureTextEntry={!showNewPassword}
                            value={newPassword}
                            onChangeText={(t) => {
                              setPasswordError(null);
                              setPasswordSuccess(null);
                              setNewPassword(t);
                            }}
                          />
                          <TouchableOpacity
                            onPress={() => setShowNewPassword((v) => !v)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Feather
                              name={showNewPassword ? 'eye-off' : 'eye'}
                              size={16}
                              color={COLORS.textMuted}
                            />
                          </TouchableOpacity>
                        </View>

                        <View style={styles.passwordFieldRow}>
                          <TextInput
                            style={styles.passwordFieldInput}
                            placeholder="Confirm New Password"
                            placeholderTextColor={COLORS.textMuted}
                            secureTextEntry={!showConfirmNewPassword}
                            value={confirmNewPassword}
                            onChangeText={(t) => {
                              setPasswordError(null);
                              setPasswordSuccess(null);
                              setConfirmNewPassword(t);
                            }}
                          />
                          <TouchableOpacity
                            onPress={() => setShowConfirmNewPassword((v) => !v)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Feather
                              name={showConfirmNewPassword ? 'eye-off' : 'eye'}
                              size={16}
                              color={COLORS.textMuted}
                            />
                          </TouchableOpacity>
                        </View>

                        {passwordError ? (
                          <Text style={styles.modalErrorText}>{passwordError}</Text>
                        ) : null}
                        {passwordSuccess ? (
                          <Text style={styles.modalSuccessText}>{passwordSuccess}</Text>
                        ) : null}

                        <TouchableOpacity
                          style={[
                            styles.modalPrimaryBtn,
                            isUpdatingPassword && { opacity: 0.7 },
                          ]}
                          disabled={isUpdatingPassword}
                          onPress={() => void handleUpdatePassword()}
                        >
                          {isUpdatingPassword ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.modalPrimaryBtnText}>Update Password</Text>
                          )}
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              )}

              {activeModal === 'SUPPORT' && (
                <View style={styles.modalBody}>
                  <Text style={styles.legalText}>
                    Need help with an active order, Meal Pass wallet transaction, or Scratch & Win reward?
                  </Text>
                  <Text style={styles.legalText}>
                    Open My Orders to track or cancel an eligible order, or contact Zisti Support once live support channels are configured for your environment.
                  </Text>
                </View>
              )}

              {activeModal === 'PRIVACY' && (
                <View style={styles.modalBody}>
                  <Text style={styles.legalText}>
                    Zisti collects only the details required to authenticate your account, deliver orders to your selected address, and process Meal Pass wallet and reward redemptions.
                  </Text>
                  <Text style={styles.legalText}>
                    Device location on the tracking screen is used strictly in the foreground for map orientation and is never shared in the background.
                  </Text>
                </View>
              )}

              {activeModal === 'TERMS' && (
                <View style={styles.modalBody}>
                  <Text style={styles.legalText}>
                    Orders placed on Zisti may be cancelled before restaurant preparation begins. Meal Pass wallet deposits apply only after verified payment confirmation.
                  </Text>
                  <Text style={styles.legalText}>
                    Scratch & Win reward codes are single-use and tied to the authenticated customer account.
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F8',
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 18,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    gap: 14,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  initialsCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primary,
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
  userPhone: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  userEmail: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  editProfileBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  guestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  guestIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  guestTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  guestSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  guestBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    width: '100%',
  },
  guestLoginBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  guestLoginBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  guestSignUpBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  guestSignUpBtnText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.9,
    paddingHorizontal: 4,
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
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    minHeight: 54,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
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
  iconBoxDestructive: {
    backgroundColor: '#FEE2E2',
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgePill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgePillHighlight: {
    backgroundColor: '#FEF2F2',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4B5563',
  },
  badgeTextHighlight: {
    color: COLORS.primary,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '82%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalBody: {
    padding: 18,
    gap: 12,
  },
  modalEmptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  addrItemCard: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    gap: 3,
  },
  addrItemCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#FEF2F2',
  },
  addrItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addrItemLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  addrSelectedTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  addrItemText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  addrItemPhone: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  modalSubheading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  labelChipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  labelChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  labelChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#FEF2F2',
  },
  labelChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  labelChipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: '#FAFAFA',
  },
  modalInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalErrorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
  },
  modalSuccessText: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '600',
  },
  passwordSection: {
    marginTop: 8,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    gap: 10,
  },
  passwordFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    backgroundColor: '#FAFAFA',
  },
  passwordFieldInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 8,
  },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  modalPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  paymentInfoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
  },
  paymentInfoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  paymentInfoSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  settingSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  legalText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});
