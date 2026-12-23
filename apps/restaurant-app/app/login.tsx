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
import { Redirect, useRouter } from 'expo-router';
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
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import { validateLoginInput } from '../utils/restaurantAuthValidation';

export default function RestaurantLoginScreen() {
  const router = useRouter();
  const {
    isAuthenticated,
    isAuthLoading,
    emailVerified,
    registrationStatus,
    loginWithCredentials,
    clearAuthError,
  } = useRestaurantStore();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  if (isAuthenticated) {
    if (!emailVerified) return <Redirect href="/email-verification" />;
    if (registrationStatus === 'APPROVED') return <Redirect href="/(tabs)" />;
    if (registrationStatus === 'NOT_SUBMITTED') {
      return <Redirect href="/restaurant-registration" />;
    }
    return <Redirect href="/registration-status" />;
  }

  const handleLogin = async () => {
    if (isAuthLoading) return;
    clearAuthError();
    setApiError(null);

    const check = validateLoginInput({ identifier, password });
    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }
    setFieldErrors({});

    const res = await loginWithCredentials(identifier.trim(), password);
    if (!res.ok) {
      setApiError(res.message);
      return;
    }

    if (!res.data.emailVerified) {
      router.replace('/email-verification');
    } else if (res.data.registrationStatus === 'APPROVED') {
      router.replace('/(tabs)');
    } else if (res.data.registrationStatus === 'NOT_SUBMITTED') {
      router.replace('/restaurant-registration');
    } else {
      router.replace('/registration-status');
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} keyboardAware>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.brandBlock}>
          <View style={styles.logoCircle}>
            <Ionicons
              name="restaurant"
              size={28}
              color={RESTAURANT_COLORS.white}
            />
          </View>
          <Text style={styles.brandName}>Zisti Partner</Text>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            Manage orders, kitchen, menu & payouts
          </Text>
        </View>

        <Card style={styles.card}>
          <Text style={RESTAURANT_TYPOGRAPHY.pageTitle}>Partner Sign In</Text>
          <Text style={styles.subText}>
            Sign in with your registered email or mobile number.
          </Text>

          {apiError ? (
            <ErrorState
              title="Sign In Failed"
              message={apiError}
              retryLabel="Dismiss"
              onRetry={() => setApiError(null)}
            />
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email or Mobile Number *</Text>
            <TextInput
              style={[styles.input, fieldErrors.identifier && styles.inputError]}
              value={identifier}
              onChangeText={(val) => {
                setIdentifier(val);
                if (fieldErrors.identifier) {
                  setFieldErrors((p) => ({ ...p, identifier: undefined }));
                }
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="owner@restaurant.com or 9876543210"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            {fieldErrors.identifier ? (
              <Text style={styles.errorText}>{fieldErrors.identifier}</Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password *</Text>
            <View
              style={[
                styles.passwordWrap,
                fieldErrors.password && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  if (fieldErrors.password) {
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }
                }}
                secureTextEntry={!showPassword}
                placeholder="Enter your password"
                placeholderTextColor={RESTAURANT_COLORS.textMuted}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}
                accessibilityLabel={
                  showPassword ? 'Hide password' : 'Show password'
                }
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={RESTAURANT_COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>
            {fieldErrors.password ? (
              <Text style={styles.errorText}>{fieldErrors.password}</Text>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => router.push('/forgot-password')}
            style={styles.forgotLink}
          >
            <Text style={styles.linkText}>Forgot Password?</Text>
          </TouchableOpacity>

          <PrimaryButton
            label="Sign In"
            onPress={handleLogin}
            loading={isAuthLoading}
            disabled={isAuthLoading}
          />
        </Card>

        <View style={styles.footerRow}>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            New restaurant partner?
          </Text>
          <TouchableOpacity onPress={() => router.push('/signup')}>
            <Text style={styles.linkText}> Create Partner Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.xl,
    paddingBottom: RESTAURANT_SPACING.lg,
    gap: RESTAURANT_SPACING.md,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 6,
  },
  logoCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: RESTAURANT_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandName: {
    fontSize: 26,
    fontWeight: '900',
    color: RESTAURANT_COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: RESTAURANT_SPACING.sm,
  },
  subText: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    marginBottom: 4,
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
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
  passwordWrap: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingLeft: 14,
    paddingRight: 6,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  eyeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputError: {
    borderColor: RESTAURANT_COLORS.error,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.accent,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
