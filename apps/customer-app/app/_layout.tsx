import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen
          name="(auth)/login"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="(auth)/signup"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="(auth)/otp"
          options={{
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="(auth)/forgot-password"
          options={{
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="restaurant/[id]"
          options={{
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="cart"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="checkout" />
        <Stack.Screen
          name="edit-profile"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="tracking/[orderId]" />
      </Stack>
    </SafeAreaProvider>
  );
}
