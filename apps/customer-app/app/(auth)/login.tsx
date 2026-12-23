import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';
import { isSocialAuthConfigured } from '../../services/authService';
import {
  getCooldownRemainingSeconds,
  isValidEmail,
  normalizeIndianMobile,
  sanitizePhoneDigits,
} from '../../utils/authValidation';

export default function LoginScreen() {
  const router = useRouter();
  const {
    loginWithCredentials,
    sendOtp,
    loginAsGuest,
    clearAuthError,
    otpSession,
    isLoading,
  } = useAuthStore();

  const [authMode, setAuthMode] = useState<'PHONE' | 'EMAIL'>('PHONE');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'PHONE' | 'EMAIL' | 'PASSWORD' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(() =>
    getCooldownRemainingSeconds(otpSession.cooldownUntil)
  );
  const submittingRef = useRef(false);

  useEffect(() => {
    const syncCooldown = () => {
      setCooldownSeconds(getCooldownRemainingSeconds(otpSession.cooldownUntil));
    };
    syncCooldown();
    if (!otpSession.cooldownUntil) return;
    const interval = setInterval(syncCooldown, 1000);
    return () => clearInterval(interval);
  }, [otpSession.cooldownUntil]);

  const handlePhoneChange = (text: string) => {
    setFormError(null);
    setCanRetry(false);
    clearAuthError();
    setPhoneNumber(sanitizePhoneDigits(text));
  };

  const handlePhoneSubmit = async () => {
    if (isLoading || submittingRef.current) return;

    const fullPhone = normalizeIndianMobile(phoneNumber);
    if (!fullPhone) {
      const msg = 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
      setFormError(msg);
      setCanRetry(false);
      Alert.alert('Invalid Mobile Number', msg);
      return;
    }

    if (otpSession.phone === fullPhone && cooldownSeconds > 0) {
      const msg = `OTP already sent. Please wait ${cooldownSeconds}s before requesting another code.`;
      setFormError(msg);
      setCanRetry(false);
      Alert.alert('Please Wait', msg, [
        {
          text: 'Enter Existing OTP',
          onPress: () =>
            router.push({ pathname: '/(auth)/otp', params: { phone: fullPhone, mode: 'login' } }),
        },
        { text: 'OK', style: 'cancel' },
      ]);
      return;
    }

    submittingRef.current = true;
    setFormError(null);
    setCanRetry(false);
    try {
      const res = await sendOtp(fullPhone);
      if (res.ok) {
        router.push({
          pathname: '/(auth)/otp',
          params: { phone: fullPhone, mode: 'login' },
        });
        return;
      }

      const msg = res.message || 'Unable to send verification code. Please try again.';
      setFormError(msg);
      setCanRetry(Boolean(res.retryable));
      if (res.retryable) {
        Alert.alert('Connection Issue', msg, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handlePhoneSubmit(); } },
        ]);
      } else {
        Alert.alert('Cannot Send OTP', msg);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const handleEmailSubmit = async () => {
    if (isLoading || submittingRef.current) return;

    if (!isValidEmail(email)) {
      const msg = 'Please enter a valid email address.';
      setFormError(msg);
      setCanRetry(false);
      Alert.alert('Invalid Email', msg);
      return;
    }
    if (password.length < 6) {
      const msg = 'Password must be at least 6 characters long.';
      setFormError(msg);
      setCanRetry(false);
      Alert.alert('Invalid Password', msg);
      return;
    }

    submittingRef.current = true;
    setFormError(null);
    setCanRetry(false);
    try {
      const res = await loginWithCredentials(email.trim(), password);
      if (res.ok) {
        router.replace('/(tabs)');
        return;
      }
      const msg = res.message || 'Invalid credentials. Please try again.';
      setFormError(msg);
      setCanRetry(Boolean(res.retryable));
      if (res.retryable) {
        Alert.alert('Connection Issue', msg, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handleEmailSubmit(); } },
        ]);
      } else {
        Alert.alert('Login Failed', msg);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const handleSocialLogin = (provider: 'Google' | 'Apple') => {
    if (isLoading || submittingRef.current) return;
    if (!isSocialAuthConfigured(provider)) {
      const msg = `${provider} Sign-In is not configured yet. Please use Mobile OTP or Email login once the Zisti backend is deployed.`;
      setFormError(msg);
      Alert.alert(`${provider} Sign-In Unavailable`, msg);
      return;
    }
    Alert.alert(
      `${provider} Sign-In`,
      `${provider} OAuth flow requires native provider SDK configuration.`
    );
  };

  const handleSkipAsGuest = () => {
    loginAsGuest();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Top Navigation */}
        <View style={styles.topNav}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSkipAsGuest}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header Branding */}
          <View style={styles.brandHeader}>
            <Text style={styles.logoTitle}>Zisti</Text>
            <Text style={styles.logoSubtitle}>VERY TASTY!</Text>
            <Text style={styles.welcomeTitle}>Welcome Back!</Text>
            <Text style={styles.welcomeDesc}>
              Log in to order your favorite dishes & track live
            </Text>
          </View>

          {/* Mode Switcher Tabs */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tab, authMode === 'PHONE' && styles.activeTab]}
              onPress={() => {
                setAuthMode('PHONE');
                setFormError(null);
                setCanRetry(false);
              }}
            >
              <Ionicons
                name="phone-portrait-outline"
                size={16}
                color={authMode === 'PHONE' ? COLORS.primary : COLORS.textMuted}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[styles.tabText, authMode === 'PHONE' && styles.activeTabText]}
              >
                Mobile Number
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, authMode === 'EMAIL' && styles.activeTab]}
              onPress={() => {
                setAuthMode('EMAIL');
                setFormError(null);
                setCanRetry(false);
              }}
            >
              <Ionicons
                name="mail-outline"
                size={16}
                color={authMode === 'EMAIL' ? COLORS.primary : COLORS.textMuted}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[styles.tabText, authMode === 'EMAIL' && styles.activeTabText]}
              >
                Email & Password
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Content */}
          {authMode === 'PHONE' ? (
            <View style={styles.formSection}>
              <Text style={styles.inputLabel}>Mobile Phone Number</Text>
              <View style={styles.phoneInputRow}>
                <View style={styles.countryCodeBox}>
                  <Text style={styles.flagEmoji}>🇮🇳</Text>
                  <Text style={styles.countryCodeText}>+91</Text>
                </View>
                <TextInput
                  style={[styles.phoneInput, focusedField === 'PHONE' && styles.inputFocused]}
                  placeholder="Enter 10-digit mobile number"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phoneNumber}
                  onFocus={() => setFocusedField('PHONE')}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={handlePhoneChange}
                />
              </View>

              {formError && authMode === 'PHONE' && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorBoxText}>{formError}</Text>
                  {canRetry && (
                    <TouchableOpacity
                      onPress={handlePhoneSubmit}
                      disabled={isLoading}
                      style={styles.retryPill}
                    >
                      <Text style={styles.retryPillText}>Retry</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <TouchableOpacity
                style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
                disabled={isLoading}
                activeOpacity={0.9}
                onPress={handlePhoneSubmit}
              >
                <View style={styles.btnContentRow}>
                  {isLoading && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />}
                  <Text style={styles.primaryBtnText}>
                    {isLoading ? 'Sending OTP...' : 'Send OTP ➔'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.formSection}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <View style={[styles.inputContainer, focusedField === 'EMAIL' && styles.inputFocused]}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={focusedField === 'EMAIL' ? COLORS.primary : COLORS.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="name@example.com"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onFocus={() => setFocusedField('EMAIL')}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(v) => {
                    setFormError(null);
                    setCanRetry(false);
                    setEmail(v);
                  }}
                />
              </View>

              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Password</Text>
              <View style={[styles.inputContainer, focusedField === 'PASSWORD' && styles.inputFocused]}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={focusedField === 'PASSWORD' ? COLORS.primary : COLORS.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onFocus={() => setFocusedField('PASSWORD')}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(v) => {
                    setFormError(null);
                    setCanRetry(false);
                    setPassword(v);
                  }}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {formError && authMode === 'EMAIL' && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorBoxText}>{formError}</Text>
                  {canRetry && (
                    <TouchableOpacity
                      onPress={handleEmailSubmit}
                      disabled={isLoading}
                      style={styles.retryPill}
                    >
                      <Text style={styles.retryPillText}>Retry</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <TouchableOpacity
                style={styles.forgotBtn}
                onPress={() => router.push('/(auth)/forgot-password')}
              >
                <Text style={styles.forgotBtnText}>Forgot Password?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
                disabled={isLoading}
                activeOpacity={0.9}
                onPress={handleEmailSubmit}
              >
                <View style={styles.btnContentRow}>
                  {isLoading && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />}
                  <Text style={styles.primaryBtnText}>
                    {isLoading ? 'Logging In...' : 'Log In'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Social Sign-In Buttons */}
          <View style={styles.socialRow}>
            <TouchableOpacity
              style={[
                styles.socialBtn,
                !isSocialAuthConfigured('Google') && styles.socialBtnUnconfigured,
              ]}
              activeOpacity={0.8}
              onPress={() => handleSocialLogin('Google')}
            >
              <Ionicons name="logo-google" size={18} color="#EA4335" />
              <Text style={styles.socialBtnText}>Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.socialBtn,
                !isSocialAuthConfigured('Apple') && styles.socialBtnUnconfigured,
              ]}
              activeOpacity={0.8}
              onPress={() => handleSocialLogin('Apple')}
            >
              <Ionicons name="logo-apple" size={18} color="#000000" />
              <Text style={styles.socialBtnText}>Apple</Text>
            </TouchableOpacity>
          </View>

          {(!isSocialAuthConfigured('Google') || !isSocialAuthConfigured('Apple')) && (
            <Text style={styles.socialUnavailableNote}>
              Social sign-in providers are not configured yet.
            </Text>
          )}

          {/* Bottom Switch to Sign Up */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don't have an account?</Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/signup')}>
              <Text style={styles.footerActionText}> Sign Up</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  brandHeader: {
    alignItems: 'center',
    marginVertical: 16,
  },
  logoTitle: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.primary,
    fontStyle: 'italic',
    letterSpacing: -1,
  },
  logoSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1C1C1C',
    letterSpacing: 3,
    marginTop: -4,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 12,
  },
  welcomeDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
    marginVertical: 14,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  activeTab: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  formSection: {
    marginTop: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  phoneInputRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginRight: 10,
    minHeight: 48,
  },
  flagEmoji: {
    fontSize: 18,
    marginRight: 6,
  },
  countryCodeText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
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
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputFocused: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFFFF',
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.textPrimary,
  },
  eyeBtn: {
    padding: 4,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: 8,
    marginBottom: 20,
  },
  forgotBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    marginBottom: 4,
    gap: 8,
  },
  errorBoxText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  retryPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EEEEEE',
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginHorizontal: 12,
    letterSpacing: 0.5,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  socialBtnUnconfigured: {
    opacity: 0.6,
    backgroundColor: '#F9FAFB',
  },
  socialBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  socialUnavailableNote: {
    textAlign: 'center',
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginBottom: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  footerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  footerActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
