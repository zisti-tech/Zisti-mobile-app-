import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RESTAURANT_COLORS } from '../theme/tokens';
import { useRestaurantStore } from '../store/restaurantStore';

export default function RootLayout() {
  const restoreSession = useRestaurantStore((s) => s.restoreSession);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: RESTAURANT_COLORS.background },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="email-verification" />
        <Stack.Screen name="restaurant-registration" />
        <Stack.Screen name="registration-status" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="availability" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="payouts" />
        <Stack.Screen name="reviews" />
        <Stack.Screen name="settings" />
      </Stack>
    </SafeAreaProvider>
  );
}
