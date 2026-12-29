import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useAuthStore } from '../../store/authStore';
import {
  isValidOtpCode,
  MIN_PASSWORD_LENGTH,
  normalizeIndianMobile,
  OTP_LENGTH,
  sanitizeOtpInput,
  sanitizePhoneDigits,
} from '../../utils/authValidation';

type RecoveryStep = 'PHONE' | 'OTP' | 'NEW_PASSWORD';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendOtp, resetPassword, isLoading } = useAuthStore();

  const [step, setStep] = useState<RecoveryStep>('PHONE');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSendOtp = async () => {
    if (isLoading || submittingRef.current) return;
    const fullPhone = normalizeIndianMobile(phoneDigits);
    if (!fullPhone) {
      const msg =
        'Please enter your registered 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
      setErrorMessage(msg);
      Alert.alert('Invalid Mobile Number', msg);
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    try {
      const res = await sendOtp(fullPhone);
      if (res.ok) {
        setStep('OTP');
        return;
      }
      const msg =
        res.message || 'Password recovery via OTP is not enabled on the server yet.';
      setErrorMessage(msg);
      Alert.alert('Cannot Send OTP', msg);
    } finally {
      submittingRef.current = false;
    }
  };

  const handleVerifyOtpStep = () => {
    if (isLoading || submittingRef.current) return;
    if (!isValidOtpCode(otpCode)) {
      const msg = `Please enter the ${OTP_LENGTH}-digit OTP sent to your mobile number.`;
      setErrorMessage(msg);
      Alert.alert('Invalid OTP', msg);
      return;
    }
    setErrorMessage(null);
    setStep('NEW_PASSWORD');
  };

  const handleSaveNewPassword = async () => {
    if (isLoading || submittingRef.current) return;
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      const msg = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
      setErrorMessage(msg);
      Alert.alert('Weak Password', msg);
      return;
    }
    if (newPassword !== confirmPassword) {
      const msg = 'New password and confirmation password do not match.';
      setErrorMessage(msg);
      Alert.alert('Password Mismatch', msg);
      return;
    }

    const fullPhone = normalizeIndianMobile(phoneDigits) || undefined;
    submittingRef.current = true;
    setErrorMessage(null);
    try {
      const res = await resetPassword(otpCode, newPassword, fullPhone);
      if (res.ok) {
        Alert.alert(
          'Password Updated',
          res.message || 'Your password has been updated. Please log in with your email and new password.',
          [{ text: 'Log In', onPress: () => router.replace('/(auth)/login') }]
        );
        return;
      }
      const msg = res.message || 'Unable to reset password right now.';
      setErrorMessage(msg);
      Alert.alert('Reset Failed', msg);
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
          <TouchableOpacity
            onPress={() => {
              if (step === 'NEW_PASSWORD') {
                setStep('OTP');
              } else if (step === 'OTP') {
                setStep('PHONE');
              } else {
                router.back();
              }
            }}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="key-outline" size={28} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Forgot Password?</Text>
          <Text style={styles.subtitle}>
            {step === 'PHONE'
              ? 'Enter your registered 10-digit mobile number to receive a verification OTP.'
              : step === 'OTP'
              ? `Enter the ${OTP_LENGTH}-digit OTP sent to +91 ${phoneDigits}.`
              : `Create a new password (minimum ${MIN_PASSWORD_LENGTH} characters).`}
          </Text>

          <View style={styles.form}>
            {step === 'PHONE' ? (
              <>
                <Text style={styles.inputLabel}>Registered Mobile Number</Text>
                <View style={styles.phoneRow}>
                  <View style={styles.countryCodeBox}>
                    <Text style={styles.countryCodeText}>+91</Text>
                  </View>
                  <View
                    style={[
                      styles.inputContainer,
                      { flex: 1 },
                      focusedField === 'phone' && styles.inputContainerFocused,
                      Boolean(errorMessage) && styles.inputContainerError,
                    ]}
                  >
                    <TextInput
                      style={styles.textInput}
                      placeholder="10-digit mobile number"
                      placeholderTextColor={COLORS.textMuted}
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phoneDigits}
                      onFocus={() => setFocusedField('phone')}
                      onBlur={() => setFocusedField(null)}
                      onChangeText={(text) => {
                        setErrorMessage(null);
                        setPhoneDigits(sanitizePhoneDigits(text));
                      }}
                    />
                  </View>
                </View>
              </>
            ) : step === 'OTP' ? (
              <>
                <Text style={styles.inputLabel}>Verification OTP</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'otp' && styles.inputContainerFocused,
                    Boolean(errorMessage) && styles.inputContainerError,
                  ]}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={18}
                    color={focusedField === 'otp' ? COLORS.primary : COLORS.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.textInput}
                    placeholder={`Enter ${OTP_LENGTH}-digit OTP`}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="number-pad"
                    maxLength={OTP_LENGTH}
                    value={otpCode}
                    onFocus={() => setFocusedField('otp')}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={(text) => {
                      setErrorMessage(null);
                      setOtpCode(sanitizeOtpInput(text, OTP_LENGTH));
                    }}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.inputLabel}>New Password</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'pw' && styles.inputContainerFocused,
                    Boolean(errorMessage) && styles.inputContainerError,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={focusedField === 'pw' ? COLORS.primary : COLORS.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.textInput}
                    placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={!showNewPassword}
                    value={newPassword}
                    onFocus={() => setFocusedField('pw')}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={(text) => {
                      setErrorMessage(null);
                      setNewPassword(text);
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowNewPassword((v) => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.inputLabel, { marginTop: 10 }]}>Confirm New Password</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'cpw' && styles.inputContainerFocused,
                    Boolean(errorMessage) && styles.inputContainerError,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={focusedField === 'cpw' ? COLORS.primary : COLORS.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Re-enter new password"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={!showConfirmPassword}
                    value={confirmPassword}
                    onFocus={() => setFocusedField('cpw')}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={(text) => {
                      setErrorMessage(null);
                      setConfirmPassword(text);
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword((v) => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
              disabled={isLoading}
              activeOpacity={0.9}
              onPress={() => {
                if (step === 'PHONE') {
                  void handleSendOtp();
                } else if (step === 'OTP') {
                  handleVerifyOtpStep();
                } else {
                  void handleSaveNewPassword();
                }
              }}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {step === 'PHONE'
                    ? 'Send OTP'
                    : step === 'OTP'
                    ? 'Verify OTP'
                    : 'Save New Password'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backToLoginBtn}
              onPress={() => router.replace('/(auth)/login')}
            >
              <Text style={styles.backToLoginText}>Back to Log In</Text>
            </TouchableOpacity>
          </View>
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
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 24,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    marginTop: 6,
    lineHeight: 20,
    marginBottom: 22,
  },
  form: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 10,
  },
  countryCodeBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    justifyContent: 'center',
  },
  countryCodeText: {
    fontSize: 14.5,
    fontWeight: '700',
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
  inputContainerFocused: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFFFF',
  },
  inputContainerError: {
    borderColor: '#DC2626',
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: '#B91C1C',
    fontWeight: '600',
    lineHeight: 17,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  backToLoginBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  backToLoginText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
