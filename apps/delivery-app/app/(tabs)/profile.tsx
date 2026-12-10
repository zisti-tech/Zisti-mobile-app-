import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';
import { useDeliveryStore } from '../../store/deliveryStore';

export default function DeliveryPartnerProfileScreen() {
  const { profile } = useDeliveryStore();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Partner Profile</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
            }}
            style={styles.avatar}
          />
          <View style={styles.profileDetails}>
            <Text style={styles.driverName}>{profile.name}</Text>
            <Text style={styles.driverId}>ID: {profile.id}</Text>
            <View style={styles.ratingBadgeRow}>
              <Ionicons name="star" size={13} color={COLORS.starGold} />
              <Text style={styles.ratingScore}>{profile.rating} Rating</Text>
              <Text style={styles.badgeDelivered}>• 420+ Trips</Text>
            </View>
          </View>
        </View>

        {/* Verification & Vehicle Info */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeader}>Vehicle & Documents</Text>

          <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
              <Ionicons name="bicycle" size={18} color={COLORS.primary} />
              <Text style={styles.infoLabel}>Vehicle</Text>
            </View>
            <Text style={styles.infoValue}>Honda Activa 6G (KA 01 EK 8842)</Text>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
              <Ionicons name="card-outline" size={18} color={COLORS.primary} />
              <Text style={styles.infoLabel}>Driving License</Text>
            </View>
            <Text style={[styles.infoValue, { color: COLORS.success }]}>
              Verified ✓
            </Text>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
              <Ionicons name="business-outline" size={18} color={COLORS.primary} />
              <Text style={styles.infoLabel}>Payout Account</Text>
            </View>
            <Text style={styles.infoValue}>HDFC Bank (**4108)</Text>
          </View>
        </View>

        {/* Support & Actions */}
        <View style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Alert.alert('Insurance', 'You are covered under Zisti Partner Accidental & Health Insurance up to ₹5,00,000.')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.textPrimary} />
              <Text style={styles.menuText}>Partner Insurance</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Alert.alert('Emergency SOS', 'Calling 24/7 Delivery Partner Emergency Response Team...')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="warning-outline" size={18} color="#DC2626" />
              <Text style={[styles.menuText, { color: '#DC2626' }]}>
                Emergency SOS
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Alert.alert('Support', 'Opening Delivery Partner Helpdesk ticket...')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="headset-outline" size={18} color={COLORS.textPrimary} />
              <Text style={styles.menuText}>Partner Help & Support</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>
          Zisti Delivery Partner v1.0.0 • Partner Support: 1800-ZISTI-DP
        </Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  profileDetails: {
    flex: 1,
    marginLeft: 14,
  },
  driverName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  driverId: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  ratingBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  ratingScore: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginLeft: 3,
  },
  badgeDelivered: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginLeft: 4,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 8,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 10,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 8,
  },
});
