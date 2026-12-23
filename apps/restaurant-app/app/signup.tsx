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
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import { validateSignUpInput } from '../utils/restaurantAuthValidation';

export default function RestaurantSignUpScreen() {
  const router = useRouter();
  const { isAuthLoading, registerOwnerAccount } = useRestaurantStore();

  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const clearFieldError = (key: string) => {
    if (!errors[key]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSignUp = async () => {
    if (isAuthLoading) return;
    setApiError(null);

    const check = validateSignUpInput({
      ownerName,
      email,
      phone,
      password,
      confirmPassword,
      acceptedTerms,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});

    const res = await registerOwnerAccount({
      ownerName: ownerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
    });

    if (!res.ok) {
      setApiError(res.message);
      return;
    }

    if (!res.data.emailVerified) {
      router.replace('/email-verification');
    } else {
      router.replace('/restaurant-registration');
    }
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
        <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
          Create Partner Account
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.card}>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            Step 1 of 2: Register the restaurant owner account.
          </Text>

          {apiError ? (
            <ErrorState
              title="Registration Error"
              message={apiError}
              retryLabel="Dismiss"
              onRetry={() => setApiError(null)}
            />
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Owner Full Name *</Text>
            <TextInput
              style={[styles.input, errors.ownerName && styles.inputError]}
              value={ownerName}
              onChangeText={(v) => {
                setOwnerName(v);
                clearFieldError('ownerName');
              }}
              placeholder="e.g. Ramesh Kumar"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            {errors.ownerName ? (
              <Text style={styles.errorText}>{errors.ownerName}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email Address *</Text>
            <TextInput
              style={[styles.input, errors.email && styles.inputError]}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clearFieldError('email');
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="owner@restaurant.com"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            {errors.email ? (
              <Text style={styles.errorText}>{errors.email}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mobile Number *</Text>
            <TextInput
              style={[styles.input, errors.phone && styles.inputError]}
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                clearFieldError('phone');
              }}
              keyboardType="phone-pad"
              placeholder="9876543210"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            {errors.phone ? (
              <Text style={styles.errorText}>{errors.phone}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password *</Text>
            <View
              style={[styles.passwordWrap, errors.password && styles.inputError]}
            >
              <TextInput
                style={styles.passwordInput}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  clearFieldError('password');
                }}
                secureTextEntry={!showPassword}
                placeholder="Min 8 chars, letter + number"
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
            {errors.password ? (
              <Text style={styles.errorText}>{errors.password}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Confirm Password *</Text>
            <TextInput
              style={[
                styles.input,
                errors.confirmPassword && styles.inputError,
              ]}
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                clearFieldError('confirmPassword');
              }}
              secureTextEntry={!showPassword}
              placeholder="Re-enter password"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            {errors.confirmPassword ? (
              <Text style={styles.errorText}>{errors.confirmPassword}</Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={styles.termsRow}
            activeOpacity={0.8}
            onPress={() => {
              setAcceptedTerms((v) => !v);
              clearFieldError('acceptedTerms');
            }}
          >
            <Ionicons
              name={acceptedTerms ? 'checkbox' : 'square-outline'}
              size={22}
              color={
                acceptedTerms
                  ? RESTAURANT_COLORS.accent
                  : RESTAURANT_COLORS.textSecondary
              }
            />
            <Text style={styles.termsText}>
              I agree to Zisti Partner Terms of Service and Privacy Policy.
            </Text>
          </TouchableOpacity>
          {errors.acceptedTerms ? (
            <Text style={styles.errorText}>{errors.acceptedTerms}</Text>
          ) : null}

          <PrimaryButton
            label="Create Account"
            onPress={handleSignUp}
            loading={isAuthLoading}
            disabled={isAuthLoading}
          />
        </Card>

        <View style={styles.footerRow}>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            Already have an account?
          </Text>
          <TouchableOpacity onPress={() => router.replace('/login')}>
            <Text style={styles.linkText}> Sign In</Text>
          </TouchableOpacity>
        </View>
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
    paddingVertical: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.md,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: RESTAURANT_SPACING.sm,
  },
  field: {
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  termsText: {
    flex: 1,
    fontSize: 12.5,
    color: RESTAURANT_COLORS.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 16,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.accent,
  },
});
