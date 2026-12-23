import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '@zisti/shared';
import { initPartnerSecureStorage } from '../services/partnerSessionStorage';
import {
  initAndRegisterExpoPush,
  subscribeToOfferNotifications,
} from '../services/pushNotificationService';
import {
  startBackgroundDeliveryTracking,
  stopBackgroundDeliveryTracking,
} from '../services/backgroundLocationService';
import { useDeliveryStore } from '../store/deliveryStore';
import { usePartnerAuthStore } from '../store/partnerAuthStore';

export default function RootLayout() {
  const router = useRouter();
  const isSessionRestored = usePartnerAuthStore((s) => s.isSessionRestored);
  const isAuthenticated = usePartnerAuthStore((s) => s.isAuthenticated);
  const accessToken = usePartnerAuthStore((s) => s.accessToken);
  const restoreSession = usePartnerAuthStore((s) => s.restoreSession);
  const fetchOfferById = useDeliveryStore((s) => s.fetchOfferById);
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    void (async () => {
      await initPartnerSecureStorage();
      await restoreSession();
    })();
  }, [restoreSession]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    void initAndRegisterExpoPush(accessToken);
    return subscribeToOfferNotifications({
      accessToken,
      onOfferReceived: (payload) => {
        void fetchOfferById(payload.assignmentId);
      },
      onOfferTapped: (payload) => {
        void fetchOfferById(payload.assignmentId).finally(() => {
          router.push({
            pathname: '/offer',
            params: { offerId: payload.assignmentId },
          });
        });
      },
    });
  }, [isAuthenticated, accessToken, fetchOfferById, router]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const hasActive = Boolean(useDeliveryStore.getState().activeDelivery);
      const authed = usePartnerAuthStore.getState().isAuthenticated;
      if (!hasActive || !authed) {
        void stopBackgroundDeliveryTracking();
      } else if (nextState === 'background' || nextState === 'active') {
        void startBackgroundDeliveryTracking();
      }
    });
    return () => sub.remove();
  }, []);

  if (!isSessionRestored) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(auth)/register" />
        <Stack.Screen name="(auth)/otp" />
        <Stack.Screen name="(auth)/recovery" />
        <Stack.Screen name="(auth)/onboarding" />
        <Stack.Screen name="(auth)/approval-status" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="offer"
          options={{
            presentation: 'transparentModal',
            animation: 'fade',
          }}
        />
        <Stack.Screen name="navigation" />
        <Stack.Screen name="complete" />
        <Stack.Screen name="support" />
        <Stack.Screen name="sos" />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
});
