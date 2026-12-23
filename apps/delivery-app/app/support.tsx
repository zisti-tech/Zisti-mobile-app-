import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePartnerAuthStore } from '../store/partnerAuthStore';
import { useDeliveryStore } from '../store/deliveryStore';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';
import {
  SupportCategory,
  SupportTicketItem,
  SupportTicketStatus,
  getPartnerSupportApiBaseUrl,
  partnerSupportService,
} from '../services/partnerSupportService';

const CATEGORIES: { key: SupportCategory; label: string }[] = [
  { key: 'ACCOUNT', label: 'Account' },
  { key: 'KYC', label: 'KYC' },
  { key: 'PAYMENTS', label: 'Payments' },
  { key: 'DELIVERY', label: 'Delivery' },
  { key: 'TECHNICAL_ISSUES', label: 'Technical Issues' },
  { key: 'OTHER', label: 'Other' },
];

const STATUS_STYLE: Record<SupportTicketStatus, { bg: string; fg: string }> = {
  OPEN: { bg: '#FEF3C7', fg: '#92400E' },
  IN_PROGRESS: { bg: '#DBEAFE', fg: '#1E40AF' },
  RESOLVED: { bg: '#DCFCE7', fg: '#15803D' },
  CLOSED: { bg: '#F3F4F6', fg: '#4B5563' },
};

export default function PartnerSupportScreen() {
  const router = useRouter();
  const { accessToken, isAuthenticated } = usePartnerAuthStore();
  const activeDelivery = useDeliveryStore((s) => s.activeDelivery);
  const backendConfigured = Boolean(getPartnerSupportApiBaseUrl());

  const [category, setCategory] = useState<SupportCategory>('DELIVERY');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (!backendConfigured || !isAuthenticated || !accessToken) return;
    setIsLoading(true);
    setErrorText(null);
    try {
      const res = await partnerSupportService.listTickets(accessToken);
      if (res.ok) {
        setTickets(res.data.tickets);
      } else {
        setErrorText('error' in res ? res.error.message : 'Unable to load support tickets.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [backendConfigured, isAuthenticated, accessToken]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!backendConfigured) {
      Alert.alert(
        'Support Unavailable',
        'Partner support service is not configured yet.',
      );
      return;
    }
    if (!isAuthenticated || !accessToken) {
      Alert.alert('Sign In Required', 'Sign in with your partner account to submit a ticket.');
      return;
    }
    if (subject.trim().length < 3 || description.trim().length < 5) {
      setErrorText('Enter a subject (min 3 chars) and description (min 5 chars).');
      return;
    }

    setIsSubmitting(true);
    setErrorText(null);
    try {
      const res = await partnerSupportService.createTicket(accessToken, {
        category,
        subject: subject.trim(),
        description: description.trim(),
        assignmentId: activeDelivery?.orderId,
      });
      if (!res.ok) {
        const msg = 'error' in res ? res.error.message : 'Ticket submission failed.';
        setErrorText(msg);
        Alert.alert('Submission Failed', msg);
        return;
      }
      setSubject('');
      setDescription('');
      setTickets((prev) => [res.data.ticket, ...prev]);
      Alert.alert('Ticket Submitted', 'Your support ticket has been recorded.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={DELIVERY_THEME.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={loadTickets}
              tintColor={DELIVERY_THEME.primary}
            />
          }
        >
          {!backendConfigured ? (
            <View style={styles.noticeCard}>
              <Ionicons name="cloud-offline-outline" size={20} color={DELIVERY_THEME.warning} />
              <Text style={styles.noticeText}>
                Support backend is not configured yet. Ticket submission and history require an active backend URL.
              </Text>
            </View>
          ) : null}

          {/* New Ticket Form */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Create Support Ticket</Text>
            <View style={styles.categoriesWrap}>
              {CATEGORIES.map((cat) => {
                const selected = category === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    style={[styles.catChip, selected && styles.catChipActive]}
                    onPress={() => setCategory(cat.key)}
                  >
                    <Text style={[styles.catText, selected && styles.catTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Subject (e.g. Payout delay)"
              placeholderTextColor="#9CA3AF"
              value={subject}
              onChangeText={setSubject}
              maxLength={160}
            />

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe your issue..."
              placeholderTextColor="#9CA3AF"
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
              maxLength={2000}
            />

            {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

            <TouchableOpacity
              style={[styles.submitBtn, isSubmitting && styles.btnDisabled]}
              disabled={isSubmitting}
              onPress={handleSubmit}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Support Ticket</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Ticket History */}
          <Text style={styles.sectionTitle}>Your Tickets</Text>
          {isLoading ? (
            <ActivityIndicator color={DELIVERY_THEME.primary} style={{ paddingVertical: 16 }} />
          ) : tickets.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                {backendConfigured
                  ? 'No support tickets submitted yet.'
                  : 'Ticket history unavailable offline.'}
              </Text>
            </View>
          ) : (
            tickets.map((t) => {
              const badge = STATUS_STYLE[t.status];
              return (
                <View key={t.id} style={styles.ticketCard}>
                  <View style={styles.ticketTop}>
                    <Text style={styles.ticketSubject} numberOfLines={1}>
                      {t.subject}
                    </Text>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusText, { color: badge.fg }]}>{t.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.ticketCat}>{t.category}</Text>
                  <Text style={styles.ticketDesc}>{t.description}</Text>
                  {t.adminNotes ? (
                    <Text style={styles.adminNotes}>Response: {t.adminNotes}</Text>
                  ) : null}
                </View>
              );
            })
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: DELIVERY_THEME.textPrimary },
  scrollContent: { padding: 16, gap: 14 },
  noticeCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  noticeText: { flex: 1, fontSize: 12.5, color: '#92400E', lineHeight: 18 },
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 12,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: DELIVERY_THEME.textPrimary },
  categoriesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  catChipActive: { backgroundColor: DELIVERY_THEME.primary },
  catText: { fontSize: 12, fontWeight: '700', color: DELIVERY_THEME.textSecondary },
  catTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: DELIVERY_THEME.textPrimary,
    backgroundColor: '#FAFAFA',
  },
  textArea: { minHeight: 96 },
  errorText: { fontSize: 12.5, fontWeight: '600', color: DELIVERY_THEME.error },
  submitBtn: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: DELIVERY_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  submitBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: DELIVERY_THEME.textPrimary },
  emptyCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: DELIVERY_THEME.textSecondary },
  ticketCard: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    gap: 6,
  },
  ticketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  ticketSubject: { flex: 1, fontSize: 14.5, fontWeight: '800', color: DELIVERY_THEME.textPrimary },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '800' },
  ticketCat: { fontSize: 11.5, fontWeight: '700', color: DELIVERY_THEME.textSecondary },
  ticketDesc: { fontSize: 13, color: DELIVERY_THEME.textPrimary, lineHeight: 18 },
  adminNotes: { fontSize: 12.5, fontWeight: '600', color: '#15803D', marginTop: 4 },
});
