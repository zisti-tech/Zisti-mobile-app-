import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePartnerAuthStore } from '../store/partnerAuthStore';
import { useDeliveryStore } from '../store/deliveryStore';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import {
  SosRequestItem,
  getPartnerSupportApiBaseUrl,
  partnerSupportService,
} from '../services/partnerSupportService';

export default function PartnerSosScreen() {
  const router = useRouter();
  const { accessToken, isAuthenticated } = usePartnerAuthStore();
  const activeDelivery = useDeliveryStore((s) => s.activeDelivery);
  const backendConfigured = Boolean(getPartnerSupportApiBaseUrl());

  const [note, setNote] = useState('');
  const [activeSos, setActiveSos] = useState<SosRequestItem | null>(null);
  const [providerNotice, setProviderNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadActiveSos = useCallback(async () => {
    if (!backendConfigured || !isAuthenticated || !accessToken) return;
    setIsLoading(true);
    try {
      const res = await partnerSupportService.getActiveSos(accessToken);
      if (res.ok) {
        setActiveSos(res.data.sosRequest);
      }
    } finally {
      setIsLoading(false);
    }
  }, [backendConfigured, isAuthenticated, accessToken]);

  useEffect(() => {
    void loadActiveSos();
  }, [loadActiveSos]);

  const submitSosConfirmed = async () => {
    if (isSubmitting) return;
    if (!backendConfigured) {
      Alert.alert(
        'Emergency SOS Unavailable',
        'Emergency SOS backend is not configured yet. Call local emergency services directly if in immediate danger.',
      );
      return;
    }
    if (!isAuthenticated || !accessToken) {
      Alert.alert('Sign In Required', 'Please sign in with your partner account.');
      return;
    }

    setIsSubmitting(true);
    setProviderNotice(null);
    try {
      let coords: { latitude?: number; longitude?: number } = {};
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (pos.coords.latitude !== 0 || pos.coords.longitude !== 0) {
            coords = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            };
          }
        }
      } catch {
        // Proceed without GPS if unavailable
      }

      const res = await partnerSupportService.triggerSos(accessToken, {
        ...coords,
        assignmentId: activeDelivery?.orderId,
        note: note.trim() || undefined,
      });

      if (!res.ok) {
        const msg = 'error' in res ? res.error.message : 'Unable to submit SOS.';
        Alert.alert('SOS Error', msg);
        return;
      }

      setActiveSos(res.data.sosRequest);
      if (!res.data.providerDispatched) {
        setProviderNotice(res.data.message);
        Alert.alert('SOS Recorded (No External Dispatch)', res.data.message);
      } else {
        Alert.alert('SOS Dispatched', res.data.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmTrigger = () => {
    if (isSubmitting || activeSos) return;
    Alert.alert(
      'Confirm Emergency SOS',
      'Only trigger Emergency SOS during an urgent safety incident on duty. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send SOS', style: 'destructive', onPress: () => void submitSosConfirmed() },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={DELIVERY_THEME.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Emergency SOS</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.warningCard}>
          <Ionicons name="warning" size={24} color="#DC2626" />
          <Text style={styles.warningTitle}>Partner Safety & Emergency</Text>
          <Text style={styles.warningSub}>
            If you are in immediate physical danger, call local emergency services directly.
          </Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={DELIVERY_THEME.primary} style={{ paddingVertical: 16 }} />
        ) : activeSos ? (
          <View style={styles.statusCard}>
            <Text style={styles.statusTitle}>Active SOS Request</Text>
            <Text style={styles.statusBadge}>Status: {activeSos.status}</Text>
            <Text style={styles.statusMeta}>
              Provider Dispatched: {activeSos.providerDispatched ? 'Yes' : 'No (Pending external provider)'}
            </Text>
            {providerNotice ? <Text style={styles.noticeText}>{providerNotice}</Text> : null}
          </View>
        ) : (
          <View style={styles.formCard}>
            <Text style={styles.label}>Optional Safety Note</Text>
            <TextInput
              style={styles.input}
              placeholder="Briefly describe the incident (optional)"
              placeholderTextColor="#9CA3AF"
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={500}
            />

            <TouchableOpacity
              style={[styles.sosBtn, isSubmitting && styles.btnDisabled]}
              disabled={isSubmitting}
              onPress={handleConfirmTrigger}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="alert-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.sosBtnText}>Trigger Emergency SOS</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: DELIVERY_THEME.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: DELIVERY_THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
  },
  backBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#B91C1C' },
  scrollContent: { padding: 16, gap: 14 },
  warningCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  warningTitle: { fontSize: 16, fontWeight: '900', color: '#991B1B' },
  warningSub: { fontSize: 13, color: '#7F1D1D', textAlign: 'center', lineHeight: 18 },
  statusCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 6,
  },
  statusTitle: { fontSize: 15.5, fontWeight: '800', color: DELIVERY_THEME.textPrimary },
  statusBadge: { fontSize: 13.5, fontWeight: '800', color: '#B91C1C' },
  statusMeta: { fontSize: 12.5, color: DELIVERY_THEME.textSecondary },
  noticeText: { fontSize: 12.5, color: '#92400E', marginTop: 4, lineHeight: 18 },
  formCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 12,
  },
  label: { fontSize: 13.5, fontWeight: '700', color: DELIVERY_THEME.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    minHeight: 84,
    fontSize: 14,
    color: DELIVERY_THEME.textPrimary,
    backgroundColor: '#FAFAFA',
    textAlignVertical: 'top',
  },
  sosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#DC2626',
  },
  btnDisabled: { opacity: 0.6 },
  sosBtnText: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
});
