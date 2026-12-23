import React, { useEffect, useRef, useState } from 'react';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  PARTNER_OTP_RESEND_COOLDOWN_SECONDS,
  canPartnerGoOnDuty,
  formatCountdown,
  getCooldownRemainingSeconds,
  getExpiryRemainingSeconds,
  isValidOtpCode,
  sanitizeOtpInput,
} from '../../utils/partnerAuthValidation';

export default function PartnerOtpScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const {
    tempPhone,
    verifyOtp,
    sendOtp,
    otpSession,
    clearAuthError,
    isLoading,
  } = usePartnerAuthStore();

  const displayPhone = phone || tempPhone || 'your registered mobile';
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [cooldownSeconds, setCooldownSeconds] = useState(() =>
    otpSession.cooldownUntil
      ? getCooldownRemainingSeconds(otpSession.cooldownUntil)
      : PARTNER_OTP_RESEND_COOLDOWN_SECONDS
  );
  const [expirySeconds, setExpirySeconds] = useState(() =>
    otpSession.expiresAt ? getExpiryRemainingSeconds(otpSession.expiresAt) : 0
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const submittingRef = useRef(false);

  const inputRefs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
  ]);

  useEffect(() => {
    const sync = () => {
      if (otpSession.cooldownUntil) {
        setCooldownSeconds(getCooldownRemainingSeconds(otpSession.cooldownUntil));
      } else {
        setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }
      if (otpSession.expiresAt) {
        setExpirySeconds(getExpiryRemainingSeconds(otpSession.expiresAt));
      } else {
        setExpirySeconds(0);
      }
    };
    sync();
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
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
      inputRefs.current[Math.min(cleaned.length - 1, 3)]?.focus();
      return;
    }

    const updated = [...digits];
    updated[index] = cleaned;
    setDigits(updated);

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
      setErrorMessage('Please enter all 4 numeric digits of your verification code.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    setCanRetry(false);
    try {
      const res = await verifyOtp(code);
      if (res.ok) {
        const currentPartner = usePartnerAuthStore.getState().partner;
        if (canPartnerGoOnDuty(currentPartner?.accountStatus)) {
          router.replace('/(tabs)');
        } else {
          router.replace('/(auth)/approval-status');
        }
        return;
      }

      setErrorMessage(res.message || 'Verification failed.');
      setCanRetry(Boolean(res.retryable));
    } finally {
      submittingRef.current = false;
    }
  };

  const handleResend = async () => {
    if (isLoading || submittingRef.current || cooldownSeconds > 0) return;
    const targetPhone = phone || tempPhone;
    if (!targetPhone) {
      Alert.alert('Missing Mobile Number', 'Please go back and enter your mobile number.');
      return;
    }
    submittingRef.current = true;
    setErrorMessage(null);
    try {
      const res = await sendOtp(targetPhone);
      if (res.ok) {
        setDigits(['', '', '', '']);
        inputRefs.current[0]?.focus();
      } else {
        setErrorMessage(res.message || 'Unable to resend OTP.');
        setCanRetry(Boolean(res.retryable));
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
        <View style={styles.topNav}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark" size={30} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Verify OTP</Text>
            <Text style={styles.subtitle}>
              Enter the 4-digit verification code sent to{' '}
              <Text style={styles.phoneHighlight}>{displayPhone}</Text>
            </Text>
            <TouchableOpacity onPress={() => router.back()} style={styles.editPhoneBtn}>
              <Text style={styles.editPhoneText}>Change mobile number</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.otpRow}>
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

          {otpSession.sentAt ? (
            <Text style={styles.expiryText}>
              {expirySeconds > 0
                ? `Code expires in ${formatCountdown(expirySeconds)}`
                : 'OTP expired — request a new code'}
            </Text>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
              {canRetry ? (
                <TouchableOpacity onPress={() => void handleVerify()} style={styles.retryPill}>
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <View style={styles.resendRow}>
            {cooldownSeconds > 0 ? (
              <Text style={styles.timerText}>Resend code in {cooldownSeconds}s</Text>
            ) : (
              <TouchableOpacity onPress={() => void handleResend()} disabled={isLoading}>
                <Text style={styles.resendLink}>Resend OTP</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
            disabled={isLoading}
            activeOpacity={0.9}
            onPress={() => void handleVerify()}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Verify & Continue</Text>
            )}
          </TouchableOpacity>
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
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  header: { alignItems: 'center', marginBottom: 8 },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.textPrimary },
  subtitle: { fontSize: 13.5, color: COLORS.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  phoneHighlight: { color: COLORS.textPrimary, fontWeight: '700' },
  editPhoneBtn: { marginTop: 8 },
  editPhoneText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 22 },
  digitBox: {
    width: 58,
    height: 64,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    textAlign: 'center',
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  digitBoxFilled: { borderColor: COLORS.primary, backgroundColor: '#FFFFFF' },
  digitBoxFocused: { borderColor: COLORS.primary, backgroundColor: '#FFFFFF' },
  expiryText: { textAlign: 'center', fontSize: 12.5, color: COLORS.textMuted, marginBottom: 12 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  retryPill: { backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  resendRow: { alignItems: 'center', marginBottom: 22 },
  timerText: { fontSize: 13, color: COLORS.textMuted },
  resendLink: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
