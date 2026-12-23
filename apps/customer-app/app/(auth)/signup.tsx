import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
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
import { useAuthStore } from '../../store/authStore';
import { resolveLegalDocumentUrl } from '../../utils/profileHelpers';
import {
  isValidEmail,
  normalizeIndianMobile,
  sanitizePhoneDigits,
} from '../../utils/authValidation';

export default function SignUpScreen() {
  const router = useRouter();
  const { signup, sendOtp, loginAsGuest, isLoading } = useAuthStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const submittingRef = useRef(false);
  const hasConfiguredPromo = process.env.EXPO_PUBLIC_FIRST_ORDER_PROMO_ENABLED === 'true';
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSignUp = async () => {
    if (isLoading || submittingRef.current) return;

    if (!name.trim()) {
      Alert.alert('Missing Name', 'Please enter your full name.');
      return;
    }
    const fullPhone = normalizeIndianMobile(phone);
    if (!fullPhone) {
      Alert.alert(
        'Invalid Mobile Number',
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.'
      );
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Password and confirmation password do not match.');
      return;
    }
    if (!agreedToTerms) {
      Alert.alert('Terms & Privacy', 'Please accept the Terms & Privacy Policy to proceed.');
      return;
    }

    submittingRef.current = true;
    try {
      const signupRes = await signup(name.trim(), email.trim(), fullPhone, password);
      if (!signupRes.ok) {
        Alert.alert('Sign Up Failed', signupRes.message || 'Unable to create your account.');
        return;
      }

      const otpRes = await sendOtp(fullPhone, name.trim(), email.trim());
      if (otpRes.ok) {
        router.push({
          pathname: '/(auth)/otp',
          params: { phone: fullPhone, mode: 'signup' },
        });
        return;
      }

      if (otpRes.retryable) {
        Alert.alert('Connection Issue', otpRes.message || 'Unable to send OTP right now.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handleSignUp(); } },
        ]);
      } else {
        Alert.alert('OTP Request Failed', otpRes.message || 'Please try again.');
      }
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
        {/* Navigation Bar */}
        <View style={styles.topNav}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              loginAsGuest();
              router.replace('/(tabs)');
            }}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Sign up to unlock exclusive discounts & speedy delivery
            </Text>
          </View>

          {/* Promo Offer Card (only when genuinely configured) */}
          {hasConfiguredPromo && (
            <View style={styles.offerBadgeCard}>
              <Text style={styles.offerBadgeIcon}>🎁</Text>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.offerBadgeTitle}>Flat 50% OFF</Text>
                <Text style={styles.offerBadgeSub}>
                  Applied automatically on your first food order!
                </Text>
              </View>
            </View>
          )}

          {/* Form Fields */}
          <View style={styles.form}>
            {/* Full Name */}
            <Text style={styles.inputLabel}>Full Name</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Enter your full name"
                placeholderTextColor={COLORS.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Mobile Number */}
            <Text style={[styles.inputLabel, { marginTop: 11 }]}>Mobile Number</Text>
            <View style={styles.phoneInputRow}>
              <View style={styles.countryCodeBox}>
                <Text style={styles.flagEmoji}>🇮🇳</Text>
                <Text style={styles.countryCodeText}>+91</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                placeholder="10-digit mobile number"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={(text) => setPhone(sanitizePhoneDigits(text))}
              />
            </View>

            {/* Email Address */}
            <Text style={[styles.inputLabel, { marginTop: 11 }]}>Email Address</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="name@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {/* Password */}
            <Text style={[styles.inputLabel, { marginTop: 11 }]}>Password</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Create a strong password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 11.5, color: COLORS.textMuted, marginTop: 4 }}>
              Minimum 6 characters required
            </Text>

            {/* Confirm Password */}
            <Text style={[styles.inputLabel, { marginTop: 11 }]}>Confirm Password</Text>
            <View
              style={[
                styles.inputContainer,
                passwordMismatch && { borderColor: '#DC2626' },
              ]}
            >
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Re-enter your password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>
            {passwordMismatch ? (
              <Text style={{ fontSize: 11.5, color: '#DC2626', fontWeight: '600', marginTop: 4 }}>
                Passwords do not match
              </Text>
            ) : null}

            {/* Terms Agreement Checkbox */}
            <TouchableOpacity
              style={styles.termsRow}
              activeOpacity={0.8}
              onPress={() => setAgreedToTerms(!agreedToTerms)}
            >
              <View style={[styles.checkbox, agreedToTerms && styles.checkboxActive]}>
                {agreedToTerms && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text style={styles.termsText}>
                I agree to Zisti's{' '}
                <Text
                  style={styles.linkText}
                  onPress={() => {
                    const url = resolveLegalDocumentUrl('terms');
                    if (url) {
                      void Linking.openURL(url);
                    } else {
                      Alert.alert(
                        'Terms of Service',
                        'Orders may be cancelled before restaurant preparation begins. Meal Pass bonuses and Scratch & Win codes are subject to Zisti account verification.'
                      );
                    }
                  }}
                >
                  Terms of Service
                </Text>{' '}
                and{' '}
                <Text
                  style={styles.linkText}
                  onPress={() => {
                    const url = resolveLegalDocumentUrl('privacy');
                    if (url) {
                      void Linking.openURL(url);
                    } else {
                      Alert.alert(
                        'Privacy Policy',
                        'Zisti collects only the details needed for account authentication, order delivery, and rewards.'
                      );
                    }
                  }}
                >
                  Privacy Policy
                </Text>
              </Text>
            </TouchableOpacity>

            {/* Sign Up CTA */}
            <TouchableOpacity
              style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
              disabled={isLoading}
              activeOpacity={0.9}
              onPress={handleSignUp}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                {isLoading && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />}
                <Text style={styles.primaryBtnText}>
                  {isLoading ? 'Sending OTP...' : 'Continue with OTP ➔'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Bottom Link to Login */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
              <Text style={styles.footerActionText}> Log In</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 24 }} />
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
    paddingHorizontal: 22,
    paddingTop: 6,
  },
  header: {
    marginVertical: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
    lineHeight: 18,
  },
  offerBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDF2F3',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 12,
    padding: 12,
    marginVertical: 12,
  },
  offerBadgeIcon: {
    fontSize: 24,
  },
  offerBadgeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  offerBadgeSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  form: {
    marginTop: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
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
  phoneInputRow: {
    flexDirection: 'row',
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
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 22,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  linkText: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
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
