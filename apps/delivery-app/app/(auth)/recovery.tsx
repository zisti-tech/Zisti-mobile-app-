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
import { usePartnerAuthStore } from '../../store/partnerAuthStore';

export default function PartnerRecoveryScreen() {
  const router = useRouter();
  const { requestRecovery, isLoading } = usePartnerAuthStore();
  const [identifier, setIdentifier] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleRecover = async () => {
    if (isLoading || submittingRef.current) return;
    if (!identifier.trim()) {
      setErrorMessage('Enter your registered mobile number or email address.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    try {
      const res = await requestRecovery(identifier.trim());
      if (res.ok) {
        Alert.alert(
          'Recovery Initiated',
          res.message || 'Recovery instructions have been sent.',
          [{ text: 'Back to Log In', onPress: () => router.replace('/(auth)/login') }]
        );
        return;
      }
      setErrorMessage(res.message || 'Account recovery service is unavailable.');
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
          <View style={styles.iconCircle}>
            <Ionicons name="key-outline" size={28} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>Account Recovery</Text>
          <Text style={styles.subtitle}>
            Enter your registered 10-digit mobile number or email address to recover partner access.
          </Text>

          <Text style={styles.inputLabel}>Mobile Number or Email</Text>
          <View style={styles.inputBox}>
            <Ionicons name="person-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile or partner@example.com"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              value={identifier}
              onChangeText={(v) => {
                setErrorMessage(null);
                setIdentifier(v);
              }}
            />
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && { opacity: 0.7 }]}
            disabled={isLoading}
            activeOpacity={0.9}
            onPress={() => void handleRecover()}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Send Recovery Request</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backLinkBtn}
            onPress={() => router.replace('/(auth)/login')}
          >
            <Text style={styles.backLinkText}>Back to Log In</Text>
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
  content: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 24 },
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
  subtitle: { fontSize: 13.5, color: COLORS.textMuted, marginTop: 6, lineHeight: 20, marginBottom: 22 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 6 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    gap: 10,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 14.5, color: COLORS.textPrimary },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: { fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  backLinkBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  backLinkText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
