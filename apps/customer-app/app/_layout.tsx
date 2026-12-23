import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '@zisti/shared';
import { initExpoSecureStorage } from '../services/sessionStorage';
import { useAuthStore } from '../store/authStore';

class CustomerErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[CustomerErrorBoundary]', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Unable to load screen</Text>
          <Text style={styles.errorSub}>{this.state.message}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => this.setState({ hasError: false, message: '' })}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  const isSessionRestored = useAuthStore((s) => s.isSessionRestored);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    void (async () => {
      await initExpoSecureStorage();
      await restoreSession();
    })();
  }, [restoreSession]);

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
      <StatusBar style="auto" />
      <CustomerErrorBoundary>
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
          name="dish/[restaurantId]/[itemId]"
          options={{
            presentation: 'modal',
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
        <Stack.Screen name="rewards" />
        <Stack.Screen name="meal-pass" />
        <Stack.Screen name="packages/monthly-lunch" />
        <Stack.Screen name="packages/mini-party" />
        <Stack.Screen name="packages/school-office" />
        <Stack.Screen name="packages/sunday-zisti" />
      </Stack>
      </CustomerErrorBoundary>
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
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#171717',
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 18,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
