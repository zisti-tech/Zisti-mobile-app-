import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@zisti/shared';
import { useAuthStore } from '../store/authStore';

export default function SplashScreen() {
  const router = useRouter();
  const { loginAsGuest } = useAuthStore();

  const handleGuest = () => {
    loginAsGuest();
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea}>
        {/* Brand Header */}
        <View style={styles.header}>
          <Text style={styles.logoTitle}>Zisti</Text>
          <Text style={styles.logoSubtitle}>VERY TASTY!</Text>
        </View>

        {/* Hero Food Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800&q=80',
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </View>

        {/* Content & Action Buttons */}
        <View style={styles.bottomContent}>
          <Text style={styles.heroText}>Delicious Food At Your Doorstep</Text>

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.signUpBtn}
              activeOpacity={0.9}
              onPress={() => router.push('/(auth)/signup')}
            >
              <Text style={styles.signUpText}>Sign Up</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.loginBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.loginText}>Login</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.skipBtn}
              activeOpacity={0.7}
              onPress={handleGuest}
            >
              <Text style={styles.skipText}>Continue as Guest →</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  header: {
    alignItems: 'center',
    marginTop: 20,
  },
  logoTitle: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    fontStyle: 'italic',
  },
  logoSubtitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 3,
    marginTop: -4,
  },
  imageContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  heroImage: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 6,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  bottomContent: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
  },
  heroText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 32,
    paddingHorizontal: 16,
  },
  buttonGroup: {
    width: '100%',
    gap: 12,
  },
  signUpBtn: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  signUpText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  loginBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  loginText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 8,
    marginTop: 4,
  },
  skipText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 14,
    fontWeight: '600',
  },
});
