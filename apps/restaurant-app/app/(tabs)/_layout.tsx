import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RESTAURANT_COLORS } from '../../theme/tokens';
import { useRestaurantStore } from '../../store/restaurantStore';

export default function RestaurantTabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const isAuthenticated = useRestaurantStore((s) => s.isAuthenticated);
  const emailVerified = useRestaurantStore((s) => s.emailVerified);
  const registrationStatus = useRestaurantStore((s) => s.registrationStatus);
  const orders = useRestaurantStore((s) => s.orders);
  const incomingCount = orders.filter((o) => o.stage === 'INCOMING').length;

  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }
  if (!emailVerified) {
    return <Redirect href="/email-verification" />;
  }
  if (registrationStatus !== 'APPROVED') {
    return <Redirect href="/registration-status" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: RESTAURANT_COLORS.accent,
        tabBarInactiveTintColor: RESTAURANT_COLORS.textSecondary,
        tabBarStyle: {
          height: 58 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: RESTAURANT_COLORS.border,
          backgroundColor: RESTAURANT_COLORS.surface,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'grid' : 'grid-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarBadge: incomingCount > 0 ? incomingCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: RESTAURANT_COLORS.accent,
            color: RESTAURANT_COLORS.white,
            fontSize: 10,
            fontWeight: '800',
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'receipt' : 'receipt-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: 'Menu',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'restaurant' : 'restaurant-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'apps' : 'apps-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}
