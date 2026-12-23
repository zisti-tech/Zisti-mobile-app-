import React from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import {
  canPartnerGoOnDuty,
  getPartnerApprovalCopy,
} from '../../utils/partnerAuthValidation';

export default function PartnerApprovalStatusScreen() {
  const router = useRouter();
  const {
    partner,
    isAuthenticated,
    isLoading,
    refreshAccountStatus,
    logout,
  } = usePartnerAuthStore();

  if (!isAuthenticated || !partner) {
    return <Redirect href="/" />;
  }

  if (canPartnerGoOnDuty(partner.accountStatus)) {
    return <Redirect href="/(tabs)" />;
  }

  const info = getPartnerApprovalCopy(partner.accountStatus);
  const iconName =
    info.tone === 'danger'
      ? 'close-circle-outline'
      : info.tone === 'warning'
      ? 'document-text-outline'
      : 'time-outline';
  const iconColor =
    info.tone === 'danger'
      ? '#DC2626'
      : info.tone === 'warning'
      ? '#D97706'
      : COLORS.primary;

  const handleRefresh = async () => {
    const res = await refreshAccountStatus();
    if (!res.ok) {
      Alert.alert('Status Unavailable', res.message || 'Unable to refresh approval status.');
    }
  };

  const handleLogout = () => {
    logout();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name={iconName} size={40} color={iconColor} />
          </View>

          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>{partner.accountStatus}</Text>
          </View>

          <Text style={styles.title}>{info.title}</Text>
          <Text style={styles.desc}>{info.description}</Text>

          <View style={styles.metaBox}>
            <Text style={styles.metaLine}>Partner: {partner.name}</Text>
            <Text style={styles.metaLine}>Mobile: {partner.phone}</Text>
          </View>

          {(partner.accountStatus === 'REGISTERED' ||
            partner.accountStatus === 'DOCUMENTS_PENDING' ||
            partner.accountStatus === 'REJECTED') && (
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={() => router.push('/(auth)/onboarding')}
            >
              <Text style={styles.refreshBtnText}>
                {partner.accountStatus === 'REJECTED'
                  ? 'Resubmit Onboarding Documents'
                  : 'Complete Onboarding'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.refreshBtn,
              (partner.accountStatus === 'REGISTERED' ||
                partner.accountStatus === 'DOCUMENTS_PENDING' ||
                partner.accountStatus === 'REJECTED') && {
                backgroundColor: '#111827',
                marginTop: 10,
              },
              isLoading && { opacity: 0.7 },
            ]}
            disabled={isLoading}
            onPress={() => void handleRefresh()}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.refreshBtnText}>Refresh Approval Status</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutBtnText}>Log Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  content: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  iconCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  statusPill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#374151', letterSpacing: 0.6 },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
  desc: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  metaBox: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    marginTop: 18,
    gap: 4,
  },
  metaLine: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  refreshBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  refreshBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  logoutBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  logoutBtnText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '700' },
});
