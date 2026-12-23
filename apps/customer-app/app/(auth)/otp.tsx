import React, { useState, useRef, useEffect } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { useAuthStore } from '../../store/authStore';
import {
  formatCountdown,
  getCooldownRemainingSeconds,
  getExpiryRemainingSeconds,
  isValidOtpCode,
  OTP_RESEND_COOLDOWN_SECONDS,
  sanitizeOtpInput,
} from '../../utils/authValidation';

export default function OtpVerificationScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const { tempPhone, verifyOtp, sendOtp, otpSession, clearAuthError, isLoading } = useAuthStore();

  const displayPhone = phone || tempPhone || 'your mobile number';

  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [timerSeconds, setTimerSeconds] = useState(() =>
    otpSession.cooldownUntil
      ? getCooldownRemainingSeconds(otpSession.cooldownUntil)
      : OTP_RESEND_COOLDOWN_SECONDS
  );
  const [expirySeconds, setExpirySeconds] = useState(() =>
    otpSession.expiresAt ? getExpiryRemainingSeconds(otpSession.expiresAt) : 0
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [lastFailedAction, setLastFailedAction] = useState<'verify' | 'resend' | null>(null);
  const [actionState, setActionState] = useState<'idle' | 'verifying' | 'resending'>('idle');
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const submittingRef = useRef(false);

  const inputRefs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
  ]);

  useEffect(() => {
    const syncTimers = () => {
      if (otpSession.cooldownUntil) {
        setTimerSeconds(getCooldownRemainingSeconds(otpSession.cooldownUntil));
      } else {
        setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }
      if (otpSession.expiresAt) {
        setExpirySeconds(getExpiryRemainingSeconds(otpSession.expiresAt));
      } else {
        setExpirySeconds(0);
      }
    };

    syncTimers();
    const interval = setInterval(syncTimers, 1000);
    return () => clearInterval(interval);
  }, [otpSession.cooldownUntil, otpSession.expiresAt]);

  const handleDigitChange = (val: string, index: number) => {
    setErrorMessage(null);
    setCanRetry(false);
    clearAuthError();

    const cleaned = sanitizeOtpInput(val, 4);
    if (cleaned.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < 4; i++) {
        next[i] = cleaned[i] || '';
      }
      setDigits(next);
      const focusIdx = Math.min(cleaned.length - 1, 3);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const updated = [...digits];
    updated[index] = cleaned;
    setDigits(updated);

    // Auto-focus next input
    if (cleaned && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    if (isLoading || submittingRef.current) return;

    const code = digits.join('');
    if (!isValidOtpCode(code)) {
      const msg = 'Please enter all 4 numeric digits of the verification code.';
      setErrorMessage(msg);
      setCanRetry(false);
      Alert.alert('Incomplete Code', msg);
      return;
    }

    if (otpSession.sentAt && expirySeconds === 0) {
      const msg = 'Your OTP has expired. Please tap Resend OTP to get a new code.';
      setErrorMessage(msg);
      setCanRetry(false);
      Alert.alert('OTP Expired', msg);
      return;
    }

    submittingRef.current = true;
    setActionState('verifying');
    setErrorMessage(null);
    setCanRetry(false);
    try {
      const res = await verifyOtp(code);
      if (res.ok) {
        Alert.alert('Welcome to Zisti!', 'Authentication successful.', [
          {
            text: 'Start Exploring',
            onPress: () => router.replace('/(tabs)'),
          },
        ]);
        return;
      }

      const msg = res.message || 'The verification code entered is incorrect.';
      setErrorMessage(msg);
      setCanRetry(Boolean(res.retryable));
      setLastFailedAction(res.retryable ? 'verify' : null);

      if (res.errorCode === 'INVALID_OTP') {
        setDigits(['', '', '', '']);
        inputRefs.current[0]?.focus();
      }

      if (res.retryable) {
        Alert.alert('Verification Error', msg, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handleVerify(); } },
        ]);
      } else if (res.errorCode === 'OTP_EXPIRED') {
        Alert.alert('OTP Expired', msg);
      } else {
        Alert.alert('Invalid OTP', msg);
      }
    } finally {
      submittingRef.current = false;
      setActionState('idle');
    }
  };

  const handleResend = async () => {
    if (timerSeconds > 0 || isLoading || submittingRef.current) return;
    if (!displayPhone || displayPhone === 'your mobile number') {
      const msg = 'Mobile number is missing. Please go back and enter your number again.';
      setErrorMessage(msg);
      Alert.alert('Missing Number', msg);
      return;
    }

    submittingRef.current = true;
    setActionState('resending');
    setErrorMessage(null);
    setCanRetry(false);
    try {
      const res = await sendOtp(displayPhone);
      if (res.ok) {
        setDigits(__DEV__ ? ['4', '8', '2', '1'] : ['', '', '', '']);
        inputRefs.current[0]?.focus();
        setTimerSeconds(OTP_RESEND_COOLDOWN_SECONDS);
        Alert.alert('Code Resent', `A new verification code has been sent to ${displayPhone}.`);
        return;
      }

      const msg = res.message || 'Unable to resend verification code.';
      setErrorMessage(msg);
      setCanRetry(Boolean(res.retryable));
      setLastFailedAction(res.retryable ? 'resend' : null);
      if (res.retryable) {
        Alert.alert('Connection Issue', msg, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => { void handleResend(); } },
        ]);
      } else {
        Alert.alert('Resend Blocked', msg);
      }
    } finally {
      submittingRef.current = false;
      setActionState('idle');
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
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark" size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Verify OTP</Text>
            <Text style={styles.subtitle}>
              We've sent a 4-digit code to{' '}
              <Text style={styles.phoneHighlight}>{displayPhone}</Text>
            </Text>
            <TouchableOpacity onPress={() => router.back()} style={styles.editPhoneBtn}>
              <Text style={styles.editPhoneText}>Change phone number</Text>
            </TouchableOpacity>
          </View>

          {/* 4 Digit Boxes */}
          <View style={styles.otpBoxesRow}>
            {digits.map((digit, index) => (
              <TextInput
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                style={[
                  styles.digitBox,
                  digit ? styles.digitBoxFilled : null,
                  focusedIndex === index ? styles.digitBoxFocused : null,
                ]}
                keyboardType="number-pad"
                maxLength={index === 0 ? 4 : 1}
                value={digit}
                onFocus={() => setFocusedIndex(index)}
                onBlur={() => setFocusedIndex(null)}
                onChangeText={(val) => handleDigitChange(val, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                selectTextOnFocus
              />
            ))}
          </View>

          {/* OTP Expiration Info */}
          {otpSession.sentAt && (
            <View style={styles.expiryRow}>
              <Ionicons
                name={expirySeconds > 0 ? 'time-outline' : 'alert-circle-outline'}
                size={14}
                color={expirySeconds > 0 ? COLORS.textMuted : '#B91C1C'}
              />
              <Text style={[styles.expiryText, expirySeconds === 0 && styles.expiryExpiredText]}>
                {expirySeconds > 0
                  ? `Code expires in ${formatCountdown(expirySeconds)}`
                  : 'OTP expired — please request a new code'}
              </Text>
            </View>
          )}

          {/* Inline Error & Retry Banner */}
          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxText}>{errorMessage}</Text>
              {canRetry && lastFailedAction && (
                <TouchableOpacity
                  onPress={() => {
                    if (lastFailedAction === 'verify') {
                      void handleVerify();
                    } else {
                      void handleResend();
                    }
                  }}
                  disabled={isLoading}
                  style={styles.retryPill}
                >
                  <Text style={styles.retryPillText}>Retry</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Resend Code Section */}
          <View style={styles.resendRow}>
            {actionState === 'resending' ? (
              <Text style={styles.timerText}>Sending a new code...</Text>
            ) : timerSeconds > 0 ? (
              <Text style={styles.timerText}>
                Resend code in <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{timerSeconds}s</Text>
              </Text>
            ) : (
              <TouchableOpacity onPress={handleResend} disabled={isLoading}>
                <Text style={styles.resendActionText}>Resend OTP</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Verify Button */}
          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
            disabled={isLoading}
            activeOpacity={0.9}
            onPress={handleVerify}
          >
            <View style={styles.btnContentRow}>
              {isLoading && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />}
              <Text style={styles.primaryBtnText}>
                {actionState === 'verifying'
                  ? 'Verifying...'
                  : actionState === 'resending'
                    ? 'Resending OTP...'
                    : 'Verify & Proceed'}
              </Text>
            </View>
          </TouchableOpacity>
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
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  phoneHighlight: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  editPhoneBtn: {
    marginTop: 6,
  },
  editPhoneText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginVertical: 12,
    gap: 6,
  },
  demoBannerText: {
    fontSize: 13,
    color: '#15803D',
    fontWeight: '600',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    marginVertical: 24,
  },
  digitBox: {
    width: 60,
    height: 68,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    textAlign: 'center',
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  digitBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFFFF',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  digitBoxFocused: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFFFF',
  },
  resendRow: {
    alignItems: 'center',
    marginBottom: 28,
  },
  timerText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  resendActionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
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
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12,
  },
  expiryText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  expiryExpiredText: {
    color: '#B91C1C',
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
    marginBottom: 14,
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
});
