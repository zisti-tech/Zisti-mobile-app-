import React, { useRef, useState } from 'react';
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, formatINR } from '@zisti/shared';
import { useDeliveryStore } from '../store/deliveryStore';

export default function CompleteDeliveryScreen() {
  const router = useRouter();
  const { activeDelivery, completeDelivery } = useDeliveryStore();

  const [otp, setOtp] = useState(['', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);

  const inputRefs = [
    useRef<React.ComponentRef<typeof TextInput> | null>(null),
    useRef<React.ComponentRef<typeof TextInput> | null>(null),
    useRef<React.ComponentRef<typeof TextInput> | null>(null),
    useRef<React.ComponentRef<typeof TextInput> | null>(null),
  ];

  const handleDigitChange = (value: string, index: number) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < 4; i++) {
        next[i] = cleaned[i] || '';
      }
      setOtp(next);
      inputRefs[Math.min(cleaned.length - 1, 3)].current?.focus();
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = cleaned;
    setOtp(newOtp);

    if (cleaned && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleConfirm = async () => {
    if (!activeDelivery || isVerifying) return;
    const fullOtp = otp.join('');
    if (fullOtp.length < 4) {
      Alert.alert('Incomplete OTP', 'Please enter all 4 digits of the delivery OTP.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await completeDelivery(fullOtp);
      if (res.ok) {
        Alert.alert(
          'Delivery Completed!',
          `Order #${activeDelivery.orderId} has been delivered successfully. ${formatINR(activeDelivery.payout)} credited to your earnings!`,
          [
            {
              text: 'View Earnings',
              onPress: () => router.replace('/(tabs)/earnings'),
            },
          ]
        );
      } else if (res.code === 'BACKEND_UNAVAILABLE') {
        Alert.alert(
          'Verification Unavailable',
          res.message || 'Delivery OTP verification backend is not configured yet.'
        );
      } else {
        Alert.alert(
          'Invalid OTP',
          res.message || 'The OTP entered does not match. Ask the customer for the 4-digit code shown on their tracking screen.'
        );
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCallCustomer = () => {
    if (!activeDelivery?.customerPhone) {
      Alert.alert('Unavailable', 'Customer phone number is not available.');
      return;
    }
    Linking.openURL(`tel:${activeDelivery.customerPhone}`);
  };

  if (!activeDelivery) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Complete Delivery</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.emptyBox}>
          <Ionicons name="bicycle-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Active Delivery</Text>
          <Text style={styles.emptySub}>
            There is no active delivery requiring OTP verification right now.
          </Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.emptyBtnText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{activeDelivery.orderId}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        {/* Customer Info Card */}
        <View style={styles.customerCard}>
          <View style={styles.customerAvatar}>
            <Ionicons name="person" size={24} color={COLORS.primary} />
          </View>
          <View style={styles.customerDetails}>
            <Text style={styles.customerName}>{activeDelivery.customerName}</Text>
            <Text style={styles.customerAddress} numberOfLines={2}>
              {activeDelivery.dropAddress}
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
                ref={(el) => {
                  inputRefs[index].current = el;
                }}
                style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                keyboardType="number-pad"
                maxLength={index === 0 ? 4 : 1}
                value={digit}
                onChangeText={(val) => handleDigitChange(val, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                selectTextOnFocus
              />
            ))}
          </View>
        </View>

        {/* Contact Customer Option */}
        {activeDelivery.customerPhone ? (
          <TouchableOpacity
            style={styles.contactRow}
            onPress={handleCallCustomer}
            activeOpacity={0.75}
          >
            <View style={styles.callCircle}>
              <Ionicons name="call" size={18} color={COLORS.success} />
            </View>
            <Text style={styles.contactText}>
              Call Customer ({activeDelivery.customerName})
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Bottom CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.confirmBtn, isVerifying && { opacity: 0.7 }]}
          disabled={isVerifying}
          activeOpacity={0.9}
          onPress={() => void handleConfirm()}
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
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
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
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  customerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerDetails: {
    flex: 1,
    marginLeft: 14,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  customerAddress: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  otpSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  otpHeroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  otpInstructions: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  otpRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  otpBox: {
    width: 56,
    height: 62,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    textAlign: 'center',
    fontSize: 24,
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
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  callCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  contactText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bottomBar: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  confirmBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
