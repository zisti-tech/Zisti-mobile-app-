import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import {
  Card,
  Divider,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SecondaryButton,
  StatusBadge,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import {
  ProfileValidationResult,
  validateProfileEdit,
} from '../utils/profileReviewsHelpers';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const partner = useRestaurantStore((s) => s.partner);
  const isProfileLoading = useRestaurantStore((s) => s.isProfileLoading);
  const profileError = useRestaurantStore((s) => s.profileError);
  const loadMyRestaurantProfile = useRestaurantStore(
    (s) => s.loadMyRestaurantProfile,
  );
  const saveMyRestaurantProfile = useRestaurantStore(
    (s) => s.saveMyRestaurantProfile,
  );
  const updatePartnerSettings = useRestaurantStore(
    (s) => s.updatePartnerSettings,
  );
  const logoutPartner = useRestaurantStore((s) => s.logoutPartner);

  useEffect(() => {
    void loadMyRestaurantProfile();
  }, [loadMyRestaurantProfile]);

  const [editVisible, setEditVisible] = useState(false);
  const [name, setName] = useState(partner.name);
  const [ownerName, setOwnerName] = useState(partner.ownerName);
  const [phone, setPhone] = useState(partner.phone);
  const [email, setEmail] = useState(partner.email);
  const [area, setArea] = useState(partner.area);
  const [city, setCity] = useState(partner.city);
  const [errors, setErrors] = useState<ProfileValidationResult['errors']>({});
  const [isSaving, setIsSaving] = useState(false);

  const openEditProfile = useCallback(() => {
    setName(partner.name);
    setOwnerName(partner.ownerName);
    setPhone(partner.phone);
    setEmail(partner.email);
    setArea(partner.area);
    setCity(partner.city);
    setErrors({});
    setIsSaving(false);
    setEditVisible(true);
  }, [partner]);

  const handleSaveProfile = useCallback(async () => {
    if (isSaving) return;
    const validation = validateProfileEdit({
      name,
      ownerName,
      phone,
      email,
      area,
      city,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      const res = await saveMyRestaurantProfile({
        name: name.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        area: area.trim(),
        city: city.trim(),
      });
      if (!res.ok) {
        Alert.alert('Update Failed', res.message);
        return;
      }
      setEditVisible(false);
    } finally {
      setIsSaving(false);
    }
  }, [
    isSaving,
    name,
    ownerName,
    phone,
    email,
    area,
    city,
    saveMyRestaurantProfile,
  ]);

  const handleSignOut = () => {
    Alert.alert('Sign Out?', 'Return to the Restaurant Partner Login screen.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          logoutPartner();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={RESTAURANT_COLORS.textPrimary}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile & Settings</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {isProfileLoading ? (
          <Card>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>
              Loading restaurant profile...
            </Text>
          </Card>
        ) : profileError ? (
          <Card>
            <Text style={[RESTAURANT_TYPOGRAPHY.caption, { color: RESTAURANT_COLORS.error }]}>
              {profileError}
            </Text>
            <TouchableOpacity
              onPress={() => void loadMyRestaurantProfile()}
              style={{ marginTop: 8, alignSelf: 'flex-start' }}
            >
              <Text style={{ color: RESTAURANT_COLORS.accent, fontWeight: '700', fontSize: 13 }}>
                Retry
              </Text>
            </TouchableOpacity>
          </Card>
        ) : null}

        {/* 1. Restaurant Identity Card */}
        <Card style={styles.profileCard}>
          <View style={styles.profileTop}>
            {partner.avatarUrl ? (
              <Image
                source={{ uri: partner.avatarUrl }}
                style={styles.avatar}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons
                  name="restaurant-outline"
                  size={24}
                  color={RESTAURANT_COLORS.accent}
                />
              </View>
            )}

            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.outletName} numberOfLines={1}>
                  {partner.name}
                </Text>
                <StatusBadge
                  label={partner.isOnline ? 'Online' : 'Offline'}
                  tone={partner.isOnline ? 'success' : 'error'}
                  showDot
                />
              </View>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                {partner.area}, {partner.city} • ID: {partner.id}
              </Text>
              {partner.cuisines?.length ? (
                <Text style={styles.cuisinesText} numberOfLines={1}>
                  {partner.cuisines.join(' • ')}
                </Text>
              ) : null}
            </View>
          </View>

          <SecondaryButton
            label="Edit Restaurant Profile"
            onPress={openEditProfile}
            leftIcon={
              <Ionicons
                name="create-outline"
                size={17}
                color={RESTAURANT_COLORS.textPrimary}
              />
            }
          />
        </Card>

        {/* 2. Account & Profile Details */}
        <SectionHeader title="Account & Outlet Details" />
        <Card padded={false}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Owner Name</Text>
            <Text style={styles.infoValue}>{partner.ownerName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Contact Phone</Text>
            <Text style={styles.infoValue}>{partner.phone}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{partner.email || 'Not set'}</Text>
          </View>
          <View style={[styles.infoRow, styles.infoRowLast]}>
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoValue}>
              {partner.area}, {partner.city}
            </Text>
          </View>
        </Card>

        {/* 3. Operational Preferences */}
        <SectionHeader title="Operational Preferences" />
        <Card padded={false}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.75}
            onPress={() => router.push('/availability')}
          >
            <View style={styles.navIconBox}>
              <Ionicons
                name="time-outline"
                size={19}
                color={RESTAURANT_COLORS.accent}
              />
            </View>
            <View style={styles.navTextCol}>
              <Text style={styles.switchTitle}>Availability & Kitchen Hours</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                {partner.openingHours} – {partner.closingHours} • Prep{' '}
                {partner.prepTimeMins}m
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={RESTAURANT_COLORS.textMuted}
            />
          </TouchableOpacity>
        </Card>

        {/* 4. Notifications & Order Automation */}
        <SectionHeader title="Notifications & Automation" />
        <Card padded={false}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <Text style={styles.switchTitle}>Incoming Order Ring Alert</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Play continuous chime for new orders
              </Text>
            </View>
            <Switch
              value={partner.soundAlertsEnabled}
              onValueChange={(soundAlertsEnabled) =>
                updatePartnerSettings({ soundAlertsEnabled })
              }
              trackColor={{
                false: RESTAURANT_COLORS.borderStrong,
                true: RESTAURANT_COLORS.successBorder,
              }}
              thumbColor={
                partner.soundAlertsEnabled
                  ? RESTAURANT_COLORS.success
                  : RESTAURANT_COLORS.surface
              }
            />
          </View>

          <View style={[styles.switchRow, styles.infoRowLast]}>
            <View style={styles.switchTextCol}>
              <Text style={styles.switchTitle}>Auto-Accept Paid Orders</Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Automatically accept prepaid orders
              </Text>
            </View>
            <Switch
              value={partner.autoAcceptOrders}
              onValueChange={(autoAcceptOrders) =>
                updatePartnerSettings({ autoAcceptOrders })
              }
              trackColor={{
                false: RESTAURANT_COLORS.borderStrong,
                true: RESTAURANT_COLORS.successBorder,
              }}
              thumbColor={
                partner.autoAcceptOrders
                  ? RESTAURANT_COLORS.success
                  : RESTAURANT_COLORS.surface
              }
            />
          </View>
        </Card>

        {/* 5. Security & Account Actions */}
        <SectionHeader title="Security & Account" />
        <PrimaryButton
          label="Switch Outlet / Sign Out"
          variant="destructive"
          onPress={handleSignOut}
          leftIcon={
            <Ionicons
              name="log-out-outline"
              size={18}
              color={RESTAURANT_COLORS.white}
            />
          }
        />

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditVisible(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
                Edit Restaurant Profile
              </Text>
              <TouchableOpacity
                onPress={() => setEditVisible(false)}
                style={styles.closeBtn}
                accessibilityLabel="Close profile editor"
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={RESTAURANT_COLORS.textPrimary}
                />
              </TouchableOpacity>
            </View>

            <Divider />

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetBody}
            >
              <Text style={styles.inputLabel}>Restaurant Name *</Text>
              <TextInput
                style={[styles.input, errors.name && styles.inputError]}
                value={name}
                onChangeText={setName}
                placeholder="Restaurant name"
              />
              {errors.name ? (
                <Text style={styles.errorText}>{errors.name}</Text>
              ) : null}

              <Text style={styles.inputLabel}>Owner Name *</Text>
              <TextInput
                style={[styles.input, errors.ownerName && styles.inputError]}
                value={ownerName}
                onChangeText={setOwnerName}
                placeholder="Owner name"
              />
              {errors.ownerName ? (
                <Text style={styles.errorText}>{errors.ownerName}</Text>
              ) : null}

              <Text style={styles.inputLabel}>Contact Phone *</Text>
              <TextInput
                style={[styles.input, errors.phone && styles.inputError]}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+91 98450 11223"
              />
              {errors.phone ? (
                <Text style={styles.errorText}>{errors.phone}</Text>
              ) : null}

              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                style={[styles.input, errors.email && styles.inputError]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="partner@restaurant.com"
              />
              {errors.email ? (
                <Text style={styles.errorText}>{errors.email}</Text>
              ) : null}

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.inputLabel}>Area *</Text>
                  <TextInput
                    style={[styles.input, errors.area && styles.inputError]}
                    value={area}
                    onChangeText={setArea}
                    placeholder="Area"
                  />
                  {errors.area ? (
                    <Text style={styles.errorText}>{errors.area}</Text>
                  ) : null}
                </View>

                <View style={styles.col}>
                  <Text style={styles.inputLabel}>City *</Text>
                  <TextInput
                    style={[styles.input, errors.city && styles.inputError]}
                    value={city}
                    onChangeText={setCity}
                    placeholder="City"
                  />
                  {errors.city ? (
                    <Text style={styles.errorText}>{errors.city}</Text>
                  ) : null}
                </View>
              </View>
            </ScrollView>

            <Divider />

            <View style={styles.sheetFooter}>
              <SecondaryButton
                label="Cancel"
                onPress={() => setEditVisible(false)}
                disabled={isSaving}
                style={styles.cancelBtn}
              />
              <PrimaryButton
                label="Save Changes"
                onPress={handleSaveProfile}
                loading={isSaving}
                disabled={isSaving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RESTAURANT_COLORS.surface,
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...RESTAURANT_TYPOGRAPHY.sectionTitle,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  profileCard: {
    padding: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: RESTAURANT_SPACING.sm,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: RESTAURANT_COLORS.accentBorder,
  },
  avatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  outletName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
  },
  cuisinesText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textSecondary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  navRow: {
    minHeight: TOUCH_TARGET_MIN + 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 12,
    gap: RESTAURANT_SPACING.sm,
  },
  navIconBox: {
    width: 38,
    height: 38,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextCol: {
    flex: 1,
    gap: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
  },
  switchTextCol: {
    flex: 1,
    marginRight: 12,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 23, 23, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: RESTAURANT_COLORS.surface,
    borderTopLeftRadius: RESTAURANT_RADII.cardLg,
    borderTopRightRadius: RESTAURANT_RADII.cardLg,
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: RESTAURANT_COLORS.borderStrong,
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: 14,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: RESTAURANT_SPACING.md,
    gap: 8,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
    marginTop: 4,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  inputError: {
    borderColor: RESTAURANT_COLORS.error,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 4,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.5,
  },
});
