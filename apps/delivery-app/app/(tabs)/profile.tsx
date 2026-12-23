import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  getOnboardingApiBaseUrl,
  onboardingService,
} from '../../services/onboardingService';
import { DELIVERY_THEME } from '../../utils/deliveryUiHelpers';
import {
  DocumentVerificationStatus,
  RemotePartnerProfileDetails,
  buildProfileViewModel,
} from '../../utils/profileHelpers';
import { BankAccountCard } from '../../components/BankAccountCard';

const STATUS_TONE_STYLES: Record<
  'info' | 'warning' | 'danger' | 'success' | 'neutral',
  { bg: string; fg: string }
> = {
  info: { bg: '#DBEAFE', fg: '#1E40AF' },
  warning: { bg: '#FEF3C7', fg: '#92400E' },
  danger: { bg: '#FEE2E2', fg: '#B91C1C' },
  success: { bg: '#DCFCE7', fg: '#15803D' },
  neutral: { bg: '#F3F4F6', fg: '#4B5563' },
};

const DOC_STATUS_MAP: Record<
  DocumentVerificationStatus,
  { label: string; bg: string; fg: string }
> = {
  NOT_UPLOADED: { label: 'Not uploaded', bg: '#F3F4F6', fg: '#4B5563' },
  UPLOADED: { label: 'Uploaded', bg: '#DBEAFE', fg: '#1E40AF' },
  UNDER_REVIEW: { label: 'Under review', bg: '#FEF3C7', fg: '#92400E' },
  APPROVED: { label: 'Approved', bg: '#DCFCE7', fg: '#15803D' },
  REJECTED: { label: 'Rejected', bg: '#FEE2E2', fg: '#B91C1C' },
  EXPIRED: { label: 'Expired', bg: '#FEE2E2', fg: '#B91C1C' },
};

const BANK_STATUS_MAP: Record<
  'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED',
  { label: string; bg: string; fg: string }
> = {
  UNCONFIGURED: { label: 'Not linked', bg: '#F3F4F6', fg: '#4B5563' },
  PENDING: { label: 'Verification pending', bg: '#FEF3C7', fg: '#92400E' },
  VERIFIED: { label: 'Verified', bg: '#DCFCE7', fg: '#15803D' },
  REJECTED: { label: 'Rejected', bg: '#FEE2E2', fg: '#B91C1C' },
};

export default function DeliveryPartnerProfileScreen() {
  const router = useRouter();
  const { partner, accessToken, isAuthenticated, logout } =
    usePartnerAuthStore();
  const [remoteProfile, setRemoteProfile] =
    useState<RemotePartnerProfileDetails | null>(null);

  const loadRemoteProfile = useCallback(async () => {
    if (!getOnboardingApiBaseUrl() || !isAuthenticated || !accessToken) {
      setRemoteProfile(null);
      return;
    }
    const res = await onboardingService.fetchOnboardingProfile({ accessToken });
    if (res.ok && res.data) {
      const d = res.data as Record<string, unknown>;
      const p = (d.partner ?? {}) as Record<string, unknown>;
      const v = (d.vehicle ?? null) as RemotePartnerProfileDetails['vehicle'] | null;
      const b = (d.bankAccount ?? null) as
        | {
            bankName?: string;
            maskedAccountNumber?: string;
            ifscCode?: string;
            verificationStatus?: 'UNCONFIGURED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
          }
        | null;
      setRemoteProfile({
        dob: typeof p.dob === 'string' ? p.dob : undefined,
        address: typeof p.address === 'string' ? p.address : undefined,
        vehicle: v,
        bankAccount:
          b && b.bankName && b.maskedAccountNumber
            ? {
                bankName: b.bankName,
                accountNumber: b.maskedAccountNumber,
                ifscCode: b.ifscCode,
                verificationStatus: b.verificationStatus,
              }
            : null,
      });
    }
  }, [isAuthenticated, accessToken]);

  useEffect(() => {
    void loadRemoteProfile();
  }, [loadRemoteProfile]);

  const viewModel = useMemo(
    () =>
      buildProfileViewModel({
        partner,
        isAuthenticated,
        remoteProfile,
      }),
    [partner, isAuthenticated, remoteProfile],
  );

  const headerTone = STATUS_TONE_STYLES[viewModel.header.statusTone];
  const bankBadge = BANK_STATUS_MAP[viewModel.bank.verificationStatus];

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out? Your secure session on this device will be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => {
            logout();
            router.replace('/');
          },
        },
      ],
    );
  };

  const handleEmergencySos = () => {
    Alert.alert(
      'Confirm Emergency SOS',
      'Use Emergency SOS only during an urgent safety incident on duty. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => router.push('/sos'),
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.headerTitle}>Partner Profile</Text>
          <Text style={styles.headerSub}>
            Account, KYC documents & safety
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 1. Profile Header Card */}
        <View style={styles.profileCard}>
          {viewModel.header.avatarUrl ? (
            <Image
              source={{ uri: viewModel.header.avatarUrl }}
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.initialsCircle}>
              <Text style={styles.initialsText}>
                {viewModel.header.initials}
              </Text>
            </View>
          )}

          <View style={styles.profileInfo}>
            <Text style={styles.partnerName} numberOfLines={2}>
              {viewModel.header.name}
            </Text>

            {viewModel.header.phone ? (
              <Text style={styles.partnerPhone}>{viewModel.header.phone}</Text>
            ) : null}

            <View style={styles.badgesRow}>
              <View
                style={[styles.statusPill, { backgroundColor: headerTone.bg }]}
              >
                <Text style={[styles.statusPillText, { color: headerTone.fg }]}>
                  {viewModel.header.statusTitle}
                </Text>
              </View>

              {viewModel.header.partnerId ? (
                <View style={styles.idPill}>
                  <Text style={styles.idPillText}>
                    ID: {viewModel.header.partnerId}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* 2. Personal Information */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            <Ionicons
              name="person-outline"
              size={18}
              color={DELIVERY_THEME.textSecondary}
            />
          </View>

          <InfoRow
            label="Full Name"
            value={viewModel.personal.fullName || 'Not provided'}
          />
          <InfoRow
            label="Mobile Number"
            value={viewModel.personal.mobileNumber || 'Not provided'}
            badge={viewModel.personal.mobileVerified ? 'Verified' : undefined}
          />
          <InfoRow
            label="Email Address"
            value={viewModel.personal.email || 'Not provided'}
          />
          <InfoRow
            label="Date of Birth"
            value={viewModel.personal.dob || 'Unavailable'}
          />
          <InfoRow
            label="Residential Address"
            value={viewModel.personal.address || 'Unavailable'}
            isLast
          />
        </View>

        {/* 3. Vehicle Information */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Vehicle Information</Text>
            <Ionicons
              name="bicycle-outline"
              size={18}
              color={DELIVERY_THEME.textSecondary}
            />
          </View>

          {!viewModel.vehicle.available ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                No vehicle details synced yet. Complete partner onboarding once connected to the verification backend.
              </Text>
            </View>
          ) : (
            <>
              <InfoRow
                label="Vehicle Type"
                value={viewModel.vehicle.vehicleType || 'Not specified'}
              />
              <InfoRow
                label="Registration No."
                value={viewModel.vehicle.registrationNumber || 'Not applicable'}
              />
              <InfoRow
                label="Make & Model"
                value={viewModel.vehicle.makeAndModel || 'Not provided'}
              />
              <InfoRow
                label="Colour"
                value={viewModel.vehicle.color || 'Not provided'}
              />
              <InfoRow
                label="Verification"
                value={
                  viewModel.vehicle.verificationStatus
                    ? DOC_STATUS_MAP[viewModel.vehicle.verificationStatus].label
                    : 'Not uploaded'
                }
                isLast
              />
            </>
          )}
        </View>

        {/* 4. Documents & Verification */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Documents & Verification</Text>
            <Ionicons
              name="document-text-outline"
              size={18}
              color={DELIVERY_THEME.textSecondary}
            />
          </View>

          <View style={styles.docsList}>
            {viewModel.documents.map((doc) => {
              const badge = DOC_STATUS_MAP[doc.status];
              return (
                <View key={doc.key} style={styles.docRow}>
                  <View style={styles.docLeft}>
                    <Text style={styles.docLabel}>{doc.label}</Text>
                    {doc.expiryDate ? (
                      <Text style={styles.docMeta}>
                        Expires: {doc.expiryDate}
                      </Text>
                    ) : null}
                    {doc.rejectionReason ? (
                      <Text style={styles.docRejection}>
                        {doc.rejectionReason}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[styles.docStatusPill, { backgroundColor: badge.bg }]}
                  >
                    <Text style={[styles.docStatusText, { color: badge.fg }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {viewModel.canOpenOnboarding ? (
            <TouchableOpacity
              style={styles.onboardingBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/(auth)/onboarding')}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={16}
                color={DELIVERY_THEME.primary}
              />
              <Text style={styles.onboardingBtnText}>
                Upload / Resubmit Onboarding Documents
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 5. Bank Account */}
        <View style={styles.bankSectionWrapper}>
          <View style={styles.bankBadgeRow}>
            <Text style={styles.bankStatusLabel}>Payout Verification:</Text>
            <View
              style={[styles.docStatusPill, { backgroundColor: bankBadge.bg }]}
            >
              <Text style={[styles.docStatusText, { color: bankBadge.fg }]}>
                {bankBadge.label}
              </Text>
            </View>
          </View>
          <BankAccountCard bankAccount={viewModel.bank.summary} />
        </View>

        {/* 6. Account & Security */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Account & Security</Text>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={DELIVERY_THEME.textSecondary}
            />
          </View>

          <InfoRow
            label="Session Status"
            value={viewModel.isSignedIn ? 'Authenticated' : 'Signed Out'}
          />
          <InfoRow
            label="Token Storage"
            value="Device SecureStore (encrypted)"
            isLast
          />

          {viewModel.isSignedIn ? (
            <TouchableOpacity
              style={styles.logoutBtn}
              activeOpacity={0.85}
              onPress={handleLogout}
            >
              <Ionicons
                name="log-out-outline"
                size={18}
                color={DELIVERY_THEME.primary}
              />
              <Text style={styles.logoutBtnText}>Log Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.signInBtn}
              activeOpacity={0.9}
              onPress={() => {
                logout();
                router.replace('/');
              }}
            >
              <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
              <Text style={styles.signInBtnText}>Sign In / Register</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 7. Help, Support & Safety */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Help, Support & Safety</Text>
            <Ionicons
              name="shield-outline"
              size={18}
              color={DELIVERY_THEME.textSecondary}
            />
          </View>

          {/* Prominent Emergency SOS card with confirmation */}
          <TouchableOpacity
            style={styles.sosCard}
            activeOpacity={0.85}
            onPress={handleEmergencySos}
          >
            <View style={styles.sosIconCircle}>
              <Ionicons name="warning" size={20} color="#DC2626" />
            </View>
            <View style={styles.sosTextCol}>
              <Text style={styles.sosTitle}>Emergency SOS</Text>
              <Text style={styles.sosSub}>
                Requires confirmation • Urgent on-duty safety assistance
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#DC2626" />
          </TouchableOpacity>

          <SupportRow
            icon="headset-outline"
            label="Partner Help & Support"
            onPress={() => router.push('/support')}
          />
          <SupportRow
            icon="shield-checkmark-outline"
            label="Partner Insurance"
            onPress={() =>
              Alert.alert(
                'Partner Insurance Unavailable',
                'Insurance coverage details will appear once connected to the Zisti partner backend.',
              )
            }
          />
          <SupportRow
            icon="flag-outline"
            label="Report an Issue"
            isLast
            onPress={() => router.push('/support')}
          />
        </View>

        <Text style={styles.versionText}>Zisti Delivery Partner v1.0.0</Text>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const InfoRow: React.FC<{
  label: string;
  value: string;
  badge?: string;
  isLast?: boolean;
}> = ({ label, value, badge, isLast }) => (
  <View style={[styles.infoRow, !isLast && styles.rowBorder]}>
    <Text style={styles.infoLabel}>{label}</Text>
    <View style={styles.infoRight}>
      {badge ? (
        <View style={styles.verifiedTag}>
          <Text style={styles.verifiedTagText}>{badge}</Text>
        </View>
      ) : null}
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  </View>
);

const SupportRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  isLast?: boolean;
}> = ({ icon, label, onPress, isLast }) => (
  <TouchableOpacity
    style={[styles.supportRow, !isLast && styles.rowBorder]}
    activeOpacity={0.8}
    onPress={onPress}
  >
    <View style={styles.supportLeft}>
      <Ionicons name={icon} size={18} color={DELIVERY_THEME.textPrimary} />
      <Text style={styles.supportText}>{label}</Text>
    </View>
    <Ionicons
      name="chevron-forward"
      size={16}
      color={DELIVERY_THEME.textSecondary}
    />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DELIVERY_THEME.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: DELIVERY_THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: DELIVERY_THEME.textPrimary,
  },
  headerSub: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  devPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  devPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.4,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 14,
  },
  avatarImage: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    borderColor: DELIVERY_THEME.primary,
  },
  initialsCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 20,
    fontWeight: '900',
    color: DELIVERY_THEME.primary,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  partnerName: {
    fontSize: 18,
    fontWeight: '900',
    color: DELIVERY_THEME.textPrimary,
  },
  partnerPhone: {
    fontSize: 13,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  idPill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  idPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  sectionCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  infoRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  verifiedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  emptyBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
  },
  emptyText: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    lineHeight: 18,
  },
  docsList: {
    gap: 10,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  docLeft: {
    flex: 1,
  },
  docLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textPrimary,
  },
  docMeta: {
    fontSize: 11.5,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  docRejection: {
    fontSize: 11.5,
    color: DELIVERY_THEME.error,
    marginTop: 2,
    fontWeight: '600',
  },
  docStatusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  docStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  onboardingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  onboardingBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  bankSectionWrapper: {
    gap: 8,
  },
  bankBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  bankStatusLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DELIVERY_THEME.textSecondary,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: DELIVERY_THEME.primary,
  },
  signInBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 12,
  },
  sosIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTextCol: {
    flex: 1,
  },
  sosTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B91C1C',
  },
  sosSub: {
    fontSize: 11.5,
    color: '#991B1B',
    marginTop: 1,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  supportLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  supportText: {
    fontSize: 14,
    fontWeight: '600',
    color: DELIVERY_THEME.textPrimary,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 4,
  },
});
