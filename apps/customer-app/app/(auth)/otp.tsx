import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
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

export default function OtpVerificationScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const { tempPhone, verifyOtp, sendOtp, isLoading } = useAuthStore();

  const displayPhone = phone || tempPhone || '+91 98765 43210';

  const [digits, setDigits] = useState(['4', '8', '2', '1']);
  const [timerSeconds, setTimerSeconds] = useState(30);

  const inputRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDigitChange = (val: string, index: number) => {
    const updated = [...digits];
    updated[index] = val;
    setDigits(updated);

    // Auto-focus next input
    if (val && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleVerify = async () => {
    const code = digits.join('');
    if (code.length < 4) {
      Alert.alert('Incomplete Code', 'Please enter all 4 digits of the verification code.');
      return;
    }

    const success = await verifyOtp(code);
    if (success) {
      Alert.alert('🎉 Welcome to Zisti!', 'Authentication successful.', [
        {
          text: 'Start Exploring',
          onPress: () => router.replace('/(tabs)'),
        },
      ]);
    } else {
      Alert.alert('Invalid OTP', 'The code entered is incorrect. (Use demo OTP: 4821)');
    }
  };

  const handleResend = async () => {
    if (timerSeconds === 0) {
      await sendOtp(displayPhone);
      setTimerSeconds(30);
      Alert.alert('Code Resent', `A new verification code has been sent to ${displayPhone}.`);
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

        <View style={styles.content}>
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

          {/* Demo Hint Banner */}
          <View style={styles.demoBanner}>
            <Ionicons name="information-circle" size={18} color="#15803D" />
            <Text style={styles.demoBannerText}>
              Demo Mode: Enter OTP <Text style={{ fontWeight: '800' }}>4821</Text>
            </Text>
          </View>

          {/* 4 Digit Boxes */}
          <View style={styles.otpBoxesRow}>
            {digits.map((digit, index) => (
              <TextInput
                key={index}
                ref={inputRefs[index]}
                style={[styles.digitBox, digit ? styles.digitBoxFilled : null]}
                keyboardType="number-pad"
                maxLength={1}
                value={digit}
                onChangeText={(val) => handleDigitChange(val, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                selectTextOnFocus
              />
            ))}
          </View>

          {/* Resend Code Section */}
          <View style={styles.resendRow}>
            {timerSeconds > 0 ? (
              <Text style={styles.timerText}>
                Resend code in <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{timerSeconds}s</Text>
              </Text>
            ) : (
              <TouchableOpacity onPress={handleResend}>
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
            <Text style={styles.primaryBtnText}>
              {isLoading ? 'Verifying...' : 'Verify & Proceed'}
            </Text>
          </TouchableOpacity>
        </View>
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
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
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
});
