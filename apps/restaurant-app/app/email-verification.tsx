import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import {
  Card,
  ErrorState,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';

export default function EmailVerificationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const {
    pendingEmail,
    partner,
    emailVerified,
    isAuthLoading,
    verifyOwnerEmail,
    resendVerification,
    logoutPartner,
  } = useRestaurantStore();

  const [token, setToken] = useState(
    typeof params.token === 'string' ? params.token : '',
  );
  const [cooldown, setCooldown] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const targetEmail = pendingEmail || partner.email || '';

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = async () => {
    if (isAuthLoading || !token.trim()) return;
    setApiError(null);
    const res = await verifyOwnerEmail(token.trim());
    if (!res.ok) {
      setApiError(res.message);
      return;
    }
    if (res.data.verified) {
      router.replace('/restaurant-registration');
    }
  };

  const handleResend = async () => {
    if (isAuthLoading || cooldown > 0 || !targetEmail) return;
    setApiError(null);
    setStatusMsg(null);
    const res = await resendVerification(targetEmail);
    if (!res.ok) {
      setApiError(res.message);
      return;
    }
    setCooldown(30);
    setStatusMsg(res.message || 'Verification email sent.');
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} keyboardAware>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={emailVerified ? 'checkmark-circle' : 'mail-unread-outline'}
              size={34}
              color={
                emailVerified
                  ? RESTAURANT_COLORS.success
                  : RESTAURANT_COLORS.accent
              }
            />
          </View>

          <StatusBadge
            label={emailVerified ? 'Email Verified' : 'Verification Pending'}
            tone={emailVerified ? 'success' : 'warning'}
          />

          <Text style={RESTAURANT_TYPOGRAPHY.pageTitle}>Verify Your Email</Text>
          <Text style={styles.centerText}>
            {targetEmail
              ? `We sent a verification link to ${targetEmail}. Open the link or paste the verification token below.`
              : 'Open the verification link from your email or enter the verification token below.'}
          </Text>

          {apiError ? (
            <ErrorState
              title="Verification Error"
              message={apiError}
              retryLabel="Dismiss"
              onRetry={() => setApiError(null)}
            />
          ) : null}

          {statusMsg ? <Text style={styles.statusMsg}>{statusMsg}</Text> : null}

          {emailVerified ? (
            <PrimaryButton
              label="Continue to Restaurant Registration"
              onPress={() => router.replace('/restaurant-registration')}
            />
          ) : (
            <>
              <TextInput
                style={styles.input}
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                placeholder="Paste verification token"
                placeholderTextColor={RESTAURANT_COLORS.textMuted}
              />

              <PrimaryButton
                label="Verify Email"
                onPress={handleVerify}
                loading={isAuthLoading}
                disabled={isAuthLoading || !token.trim()}
              />

              <SecondaryButton
                label={
                  cooldown > 0
                    ? `Resend Email (${cooldown}s)`
                    : 'Resend Verification Email'
                }
                onPress={handleResend}
                disabled={isAuthLoading || cooldown > 0 || !targetEmail}
              />
            </>
          )}

          <SecondaryButton
            label="Back to Sign In"
            onPress={() => {
              void logoutPartner().then(() => router.replace('/login'));
            }}
          />
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: RESTAURANT_SPACING.lg,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: RESTAURANT_SPACING.sm,
    alignItems: 'stretch',
  },
  iconCircle: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  centerText: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  statusMsg: {
    fontSize: 13,
    fontWeight: '600',
    color: RESTAURANT_COLORS.success,
  },
});
