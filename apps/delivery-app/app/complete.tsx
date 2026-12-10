import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';

export default function CompleteDeliveryScreen() {
  const router = useRouter();
  const { activeDelivery, completeDelivery } = useDeliveryStore();

  const [otp, setOtp] = useState(['4', '8', '2', '1']);
  const [isVerifying, setIsVerifying] = useState(false);

  const inputRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  const handleDigitChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleConfirm = () => {
    const fullOtp = otp.join('');
    if (fullOtp.length < 4) {
      Alert.alert('Incomplete OTP', 'Please enter all 4 digits of the delivery OTP.');
      return;
    }

    setIsVerifying(true);
    setTimeout(() => {
      const success = completeDelivery(fullOtp);
      setIsVerifying(false);

      if (success) {
        Alert.alert(
          '🎉 Delivery Completed!',
          `Order #${activeDelivery?.orderId || 'Z123456'} has been delivered successfully. ${formatINR(activeDelivery?.payout || 62)} credited to your earnings!`,
          [
            {
              text: 'View Earnings',
              onPress: () => router.replace('/(tabs)/earnings'),
            },
          ]
        );
      } else {
        Alert.alert(
          'Invalid OTP',
          `The OTP entered does not match. Ask the customer for the 4-digit code shown on their tracking screen (Test code: 4821).`
        );
      }
    }, 600);
  };

  const handleCallCustomer = () => {
    Linking.openURL(`tel:${activeDelivery?.customerPhone || '9876543210'}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{activeDelivery?.orderId || 'Z123456'}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        {/* Customer Info Card */}
        <View style={styles.customerCard}>
          <View style={styles.customerAvatar}>
            <Ionicons name="person" size={24} color={COLORS.primary} />
          </View>
          <View style={styles.customerDetails}>
            <Text style={styles.customerName}>
              {activeDelivery?.customerName || 'Rahul Sharma'}
            </Text>
            <Text style={styles.customerAddress} numberOfLines={2}>
              {activeDelivery?.dropAddress || '123, 4th Cross, HSR Layout, Bangalore'}
            </Text>
          </View>
        </View>

        {/* OTP Input Card */}
        <View style={styles.otpSectionCard}>
          <Text style={styles.otpHeroTitle}>Enter OTP</Text>
          <Text style={styles.otpInstructions}>
            Ask customer for the 4-digit OTP on their screen to complete delivery
          </Text>

          {/* 4-Digit Boxes */}
          <View style={styles.otpRow}>
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={inputRefs[index]}
                style={[styles.otpBox, digit && styles.otpBoxFilled]}
                keyboardType="number-pad"
                maxLength={1}
                value={digit}
                onChangeText={(val) => handleDigitChange(val, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                selectTextOnFocus
              />
            ))}
          </View>
        </View>

        {/* Contact Customer Option */}
        <TouchableOpacity
          style={styles.contactRow}
          onPress={handleCallCustomer}
          activeOpacity={0.75}
        >
          <View style={styles.callCircle}>
            <Ionicons name="call" size={18} color={COLORS.success} />
          </View>
          <Text style={styles.contactText}>Call Customer ({activeDelivery?.customerName || 'Rahul Sharma'})</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.confirmBtn, isVerifying && { opacity: 0.7 }]}
          disabled={isVerifying}
          activeOpacity={0.9}
          onPress={handleConfirm}
        >
          <Text style={styles.confirmBtnText}>
            {isVerifying ? 'Verifying...' : 'Confirm Delivery'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  content: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  customerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  customerAddress: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  otpSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  otpHeroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  otpInstructions: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  otpRow: {
    flexDirection: 'row',
    gap: 12,
  },
  otpBox: {
    width: 58,
    height: 64,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    textAlign: 'center',
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  otpBoxFilled: {
    borderColor: COLORS.primary,
    backgroundColor: '#FFFFFF',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  callCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  contactText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bottomBar: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  confirmBtn: {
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
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
