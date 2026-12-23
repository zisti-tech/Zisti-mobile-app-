import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../theme/tokens';
import {
  Card,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '../components/ui';
import { useRestaurantStore } from '../store/restaurantStore';

export default function RegistrationStatusScreen() {
  const router = useRouter();
  const {
    registrationStatus,
    rejectionReason,
    partner,
    refreshRegistrationStatus,
    logoutPartner,
  } = useRestaurantStore();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshRegistrationStatus();
    } finally {
      setRefreshing(false);
    }
  }, [refreshRegistrationStatus]);

  const badgeTone =
    registrationStatus === 'APPROVED'
      ? 'success'
      : registrationStatus === 'REJECTED'
      ? 'error'
      : registrationStatus === 'PENDING_REVIEW'
      ? 'warning'
      : 'neutral';

  const statusTitle =
    registrationStatus === 'APPROVED'
      ? 'Restaurant Approved'
      : registrationStatus === 'REJECTED'
      ? 'Registration Needs Attention'
      : registrationStatus === 'PENDING_REVIEW'
      ? 'Application Under Review'
      : 'Registration Incomplete';

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={RESTAURANT_COLORS.accent}
            colors={[RESTAURANT_COLORS.accent]}
          />
        }
      >
        <Card style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={
                registrationStatus === 'APPROVED'
                  ? 'checkmark-circle'
                  : registrationStatus === 'REJECTED'
                  ? 'alert-circle'
                  : 'time-outline'
              }
              size={34}
              color={
                registrationStatus === 'APPROVED'
                  ? RESTAURANT_COLORS.success
                  : registrationStatus === 'REJECTED'
                  ? RESTAURANT_COLORS.error
                  : RESTAURANT_COLORS.warning
              }
            />
          </View>

          <StatusBadge
            label={registrationStatus.replace(/_/g, ' ')}
            tone={badgeTone}
          />

          <Text style={RESTAURANT_TYPOGRAPHY.pageTitle}>{statusTitle}</Text>
          <Text style={RESTAURANT_TYPOGRAPHY.secondary}>
            {registrationStatus === 'APPROVED'
              ? `${partner.name} is verified and ready to accept orders.`
              : registrationStatus === 'REJECTED'
              ? rejectionReason ||
                'Please review your restaurant details and resubmit.'
              : registrationStatus === 'PENDING_REVIEW'
              ? 'Our onboarding team is reviewing your restaurant details. Pull down to refresh status.'
              : 'Complete your restaurant registration to start receiving orders.'}
          </Text>

          {registrationStatus === 'APPROVED' ? (
            <PrimaryButton
              label="Open Restaurant Dashboard"
              onPress={() => router.replace('/(tabs)')}
            />
          ) : registrationStatus === 'REJECTED' ||
            registrationStatus === 'NOT_SUBMITTED' ? (
            <PrimaryButton
              label={
                registrationStatus === 'REJECTED'
                  ? 'Update & Resubmit'
                  : 'Complete Registration'
              }
              onPress={() => router.replace('/restaurant-registration')}
            />
          ) : (
            <SecondaryButton
              label="Refresh Approval Status"
              onPress={handleRefresh}
              loading={refreshing}
            />
          )}

          <SecondaryButton
            label="Sign Out"
            onPress={() => {
              void logoutPartner().then(() => router.replace('/login'));
            }}
          />
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: RESTAURANT_SPACING.lg,
  },
  card: {
    padding: RESTAURANT_SPACING.screen,
    gap: RESTAURANT_SPACING.sm,
  },
  iconCircle: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
