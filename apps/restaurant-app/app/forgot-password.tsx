import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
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
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import { isValidEmail } from '../utils/restaurantAuthValidation';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { isAuthLoading, requestPasswordResetEmail } = useRestaurantStore();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (isAuthLoading) return;
    setApiError(null);
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid registered email address.');
      return;
    }
    setEmailError(null);

    const res = await requestPasswordResetEmail(email.trim());
    if (!res.ok) {
      setApiError(res.message);
      return;
    }
    setSubmitted(true);
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} keyboardAware>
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
        <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>Forgot Password</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.card}>
          {submitted ? (
            <View style={styles.successBlock}>
              <Ionicons
                name="mail-outline"
                size={36}
                color={RESTAURANT_COLORS.success}
              />
              <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
                Check Your Email
              </Text>
              <Text style={styles.centerText}>
                If an account exists for {email.trim()}, password reset
                instructions have been sent.
              </Text>
              <PrimaryButton
                label="Enter Reset Token / Link"
                onPress={() => router.push('/reset-password')}
              />
              <SecondaryButton
                label="Back to Sign In"
                onPress={() => router.replace('/login')}
              />
            </View>
          ) : (
            <>
              <Text style={RESTAURANT_TYPOGRAPHY.cardTitle}>
                Reset your partner password
              </Text>
              <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
                Enter your registered email address and we will send a password
                reset link.
              </Text>

              {apiError ? (
                <ErrorState
                  title="Request Failed"
                  message={apiError}
                  retryLabel="Retry"
                  onRetry={handleSubmit}
                />
              ) : null}

              <Text style={styles.label}>Registered Email *</Text>
              <TextInput
                style={[styles.input, emailError && styles.inputError]}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="owner@restaurant.com"
                placeholderTextColor={RESTAURANT_COLORS.textMuted}
              />
              {emailError ? (
                <Text style={styles.errorText}>{emailError}</Text>
              ) : null}

              <PrimaryButton
                label="Send Reset Email"
                onPress={handleSubmit}
                loading={isAuthLoading}
                disabled={isAuthLoading}
              />
            </>
          )}
        </Card>
      </ScrollView>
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
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.lg,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: RESTAURANT_SPACING.sm,
  },
  label: {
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
  successBlock: {
    alignItems: 'center',
    gap: RESTAURANT_SPACING.sm,
  },
  centerText: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    textAlign: 'center',
  },
});
