import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';
import { usePartnerAuthStore } from '../store/partnerAuthStore';
import { canPartnerGoOnDuty } from '../utils/partnerAuthValidation';

export default function PartnerWelcomeScreen() {
  const router = useRouter();
  const { isAuthenticated, isGuest, partner, loginAsGuest } =
    usePartnerAuthStore();

  if ((isAuthenticated || (__DEV__ && isGuest)) && partner) {
    if (canPartnerGoOnDuty(partner.accountStatus)) {
      return <Redirect href="/(tabs)" />;
    }
    return <Redirect href="/(auth)/approval-status" />;
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Branding Header */}
          <View style={styles.brandSection}>
            <View style={styles.badgePill}>
              <Ionicons name="bicycle" size={16} color={COLORS.primary} />
              <Text style={styles.badgeText}>DELIVERY PARTNER</Text>
            </View>
            <Text style={styles.logoText}>Zisti</Text>
            <Text style={styles.tagline}>VERY TASTY • PARTNER FLEET</Text>
          </View>

          {/* Center Hero */}
          <View style={styles.heroCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="navigate" size={38} color={COLORS.primary} />
            </View>
            <Text style={styles.heroTitle}>Deliver with Zisti</Text>
            <Text style={styles.heroSubtitle}>
              Flexible shifts, transparent trip payouts, and live route guidance across your city.
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.loginBtn}
              activeOpacity={0.9}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.loginBtnText}>Log In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.registerBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/(auth)/register')}
            >
              <Text style={styles.registerBtnText}>Register as Delivery Partner</Text>
            </TouchableOpacity>

            {__DEV__ ? (
              <TouchableOpacity
                style={styles.guestBtn}
                activeOpacity={0.75}
                onPress={() => {
                  loginAsGuest();
                  router.replace('/(tabs)');
                }}
              >
                <Text style={styles.guestBtnText}>Continue as Guest (DEV) →</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
  },
  brandSection: {
    alignItems: 'center',
    marginTop: 12,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    gap: 6,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.8,
  },
  logoText: {
    fontSize: 44,
    fontWeight: '900',
    color: '#FFFFFF',
    fontStyle: 'italic',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.88)',
    letterSpacing: 2,
    marginTop: 2,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  buttonGroup: {
    gap: 12,
    width: '100%',
  },
  loginBtn: {
    backgroundColor: '#FFFFFF',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  registerBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  guestBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestBtnText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 14,
    fontWeight: '700',
  },
});
