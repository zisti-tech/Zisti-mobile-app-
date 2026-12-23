import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';
import { validatePasswordResetInput } from '../utils/restaurantAuthValidation';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const { isAuthLoading, confirmPasswordReset } = useRestaurantStore();

  const [token, setToken] = useState(
    typeof params.token === 'string' ? params.token : '',
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    token?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const handleReset = async () => {
    if (isAuthLoading) return;
    setApiError(null);

    const check = validatePasswordResetInput({
      token,
      password,
      confirmPassword,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});

    const res = await confirmPasswordReset({
      token: token.trim(),
      newPassword: password,
    });
    if (!res.ok) {
      setApiError(res.message);
      return;
    }

    Alert.alert(
      'Password Updated',
      'Your password has been reset. Please sign in with your new password.',
      [{ text: 'Sign In', onPress: () => router.replace('/login') }],
    );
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
        <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>Reset Password</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.card}>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            Enter the reset token from your email and choose a new password.
          </Text>

          {apiError ? (
            <ErrorState
              title="Reset Failed"
              message={apiError}
              retryLabel="Dismiss"
              onRetry={() => setApiError(null)}
            />
          ) : null}

          <Text style={styles.label}>Reset Token *</Text>
          <TextInput
            style={[styles.input, errors.token && styles.inputError]}
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            placeholder="Paste reset token"
            placeholderTextColor={RESTAURANT_COLORS.textMuted}
          />
          {errors.token ? (
            <Text style={styles.errorText}>{errors.token}</Text>
          ) : null}

          <Text style={styles.label}>New Password *</Text>
          <View
            style={[styles.passwordWrap, errors.password && styles.inputError]}
          >
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Min 8 chars, letter + number"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((v) => !v)}
              style={styles.eyeBtn}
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

          <Text style={styles.label}>Confirm New Password *</Text>
          <TextInput
            style={[styles.input, errors.confirmPassword && styles.inputError]}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
            placeholder="Re-enter new password"
            placeholderTextColor={RESTAURANT_COLORS.textMuted}
          />
          {errors.confirmPassword ? (
            <Text style={styles.errorText}>{errors.confirmPassword}</Text>
          ) : null}

          <PrimaryButton
            label="Update Password"
            onPress={handleReset}
            loading={isAuthLoading}
            disabled={isAuthLoading}
          />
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
});
