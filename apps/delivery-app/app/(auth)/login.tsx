import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  canPartnerGoOnDuty,
  isValidEmail,
  normalizeIndianMobile,
} from '../../utils/partnerAuthValidation';

export default function PartnerLoginScreen() {
  const router = useRouter();
  const { loginWithPassword, clearAuthError, isLoading } = usePartnerAuthStore();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'id' | 'pw' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (isLoading || submittingRef.current) return;

    const rawId = identifier.trim();
    const isEmailInput = rawId.includes('@');
    const normalizedPhone = isEmailInput ? null : normalizeIndianMobile(rawId);

    if (!rawId || (isEmailInput ? !isValidEmail(rawId) : !normalizedPhone)) {
      const msg = 'Please enter your registered email or 10-digit Indian mobile number.';
      setFormError(msg);
      setCanRetry(false);
      return;
    }

    if (password.length < 6) {
      setFormError('Please enter your password (at least 6 characters).');
      setCanRetry(false);
      return;
    }

    submittingRef.current = true;
    setFormError(null);
    setCanRetry(false);
    try {
      const res = await loginWithPassword(
        isEmailInput ? rawId : normalizedPhone || rawId,
        password,
      );
      if (res.ok) {
        if (canPartnerGoOnDuty(res.accountStatus)) {
          router.replace('/(tabs)');
        } else {
          router.replace('/(auth)/approval-status');
        }
        return;
      }
      setFormError(res.message || 'Unable to sign in right now.');
      setCanRetry(Boolean(res.retryable));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={styles.topNav}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Partner Log In</Text>
            <Text style={styles.subtitle}>
              Sign in with your registered email or mobile number and password
            </Text>
          </View>

          <Text style={styles.inputLabel}>Email or Mobile Number</Text>
          <View style={styles.phoneRow}>
            <TextInput
              style={[
                styles.phoneInput,
                focusedField === 'id' && styles.phoneInputFocused,
              ]}
              placeholder="partner@example.com or 10-digit mobile"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={identifier}
              onFocus={() => setFocusedField('id')}
              onBlur={() => setFocusedField(null)}
              onChangeText={(text) => {
                setFormError(null);
                setCanRetry(false);
                clearAuthError();
                setIdentifier(text);
              }}
            />
          </View>

          <Text style={styles.inputLabel}>Password</Text>
          <View
            style={[
              styles.passwordBox,
              focusedField === 'pw' && styles.phoneInputFocused,
            ]}
          >
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter password"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry={!showPassword}
              value={password}
              onFocus={() => setFocusedField('pw')}
              onBlur={() => setFocusedField(null)}
              onChangeText={(text) => {
                setFormError(null);
                setCanRetry(false);
                clearAuthError();
                setPassword(text);
              }}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>

          {formError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{formError}</Text>
              {canRetry ? (
                <TouchableOpacity onPress={() => void handleSubmit()} style={styles.retryPill}>
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.recoveryBtn}
            onPress={() => router.push('/(auth)/recovery')}
          >
            <Text style={styles.recoveryText}>Trouble signing in? Recover Account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
            disabled={isLoading}
            activeOpacity={0.9}
            onPress={() => void handleSubmit()}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Log In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to Zisti Fleet?</Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text style={styles.footerLink}> Register as Partner</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  topNav: { paddingHorizontal: 20, paddingVertical: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 24 },
  header: { marginBottom: 24 },
  title: { fontSize: 26, fontWeight: '900', color: COLORS.textPrimary },
  subtitle: { fontSize: 13.5, color: COLORS.textMuted, marginTop: 6, lineHeight: 20 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 8 },
  phoneRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  countryBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
  },
  countryText: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  phoneInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  phoneInputFocused: { borderColor: COLORS.primary, backgroundColor: '#FFFFFF' },
  passwordBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  retryPill: { backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  recoveryBtn: { alignSelf: 'flex-end', marginBottom: 20 },
  recoveryText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
  footerText: { fontSize: 13.5, color: COLORS.textSecondary },
  footerLink: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
});
