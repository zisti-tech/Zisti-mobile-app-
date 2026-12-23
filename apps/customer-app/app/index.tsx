import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@zisti/shared';
import { CinematicSpiceBackground } from '../components/CinematicSpiceBackground';
import { useAuthStore } from '../store/authStore';

const ZISTI_OFFICIAL_LOGO = require('../assets/zisti-logo-transparent.png');

export default function SplashScreen() {
  const router = useRouter();
  const { loginAsGuest } = useAuthStore();
  const { width, height } = useWindowDimensions();

  const isVerySmallWidth = width < 360;
  const isCompactHeight = height < 680;
  const isShortLandscape = width > height && height < 500;
  const isTabletOrWide = width >= 600;
  const logoWidth = isShortLandscape
    ? Math.min(130, Math.round(height * 0.28))
    : Math.min(220, Math.max(136, Math.round(Math.min(width * 0.48, height * 0.25))));
  const horizontalPadding = isVerySmallWidth ? 18 : 24;
  const headlineSize = isShortLandscape ? 23 : isVerySmallWidth ? 26 : isCompactHeight ? 28 : 33;
  const headlineLineHeight = headlineSize + 6;
  const buttonHeight = isShortLandscape ? 44 : isCompactHeight ? 46 : 52;

  const entranceOpacity = useRef(new Animated.Value(0)).current;
  const entranceShift = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!mounted) return;
        if (reduce) {
          entranceOpacity.setValue(1);
          entranceShift.setValue(0);
          return;
        }
        Animated.parallel([
          Animated.timing(entranceOpacity, {
            toValue: 1,
            duration: 460,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(entranceShift, {
            toValue: 0,
            duration: 460,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();
      })
      .catch(() => {
        entranceOpacity.setValue(1);
        entranceShift.setValue(0);
      });

    return () => {
      mounted = false;
    };
  }, [entranceOpacity, entranceShift]);

  const handleGuest = () => {
    loginAsGuest();
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <CinematicSpiceBackground />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: horizontalPadding,
              maxWidth: isTabletOrWide ? 460 : undefined,
              width: '100%',
              alignSelf: 'center',
            },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Upper-Middle Brand Logo & Hero Copy */}
          <Animated.View
            style={[
              styles.centerHero,
              isCompactHeight && styles.centerHeroCompact,
              {
                opacity: entranceOpacity,
                transform: [{ translateY: entranceShift }],
              },
            ]}
          >
            <Image
              source={ZISTI_OFFICIAL_LOGO}
              style={[
                styles.logoImage,
                isCompactHeight && { marginBottom: 14 },
                {
                  width: logoWidth,
                  height: Math.round(logoWidth * (141 / 198)),
                },
              ]}
              resizeMode="contain"
              accessibilityLabel="Zisti Very Tasty official logo"
            />

            <Text
              style={[
                styles.heroText,
                { fontSize: headlineSize, lineHeight: headlineLineHeight },
              ]}
            >
              India's new{'\n'}food delivery app
            </Text>
            <Text style={[styles.heroSubtext, isVerySmallWidth && { fontSize: 13 }]}>
              Order food online from the best restaurants near you
            </Text>
          </Animated.View>

          {/* Bottom Action Buttons */}
          <Animated.View
            style={[
              styles.buttonGroup,
              {
                opacity: entranceOpacity,
                transform: [{ translateY: entranceShift }],
              },
            ]}
          >
            <View
              style={
                isShortLandscape
                  ? { flexDirection: 'row', gap: 10, width: '100%' }
                  : { gap: 11, width: '100%' }
              }
            >
              <TouchableOpacity
                style={[
                  styles.signUpBtn,
                  { minHeight: buttonHeight },
                  isShortLandscape && { flex: 1 },
                ]}
                activeOpacity={0.9}
                onPress={() => router.push('/(auth)/signup')}
              >
                <Text style={styles.signUpText}>Sign Up</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.loginBtn,
                  { minHeight: buttonHeight },
                  isShortLandscape && { flex: 1 },
                ]}
                activeOpacity={0.85}
                onPress={() => router.push('/(auth)/login')}
              >
                <Text style={styles.loginText}>Log In</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.skipBtn}
              activeOpacity={0.75}
              onPress={handleGuest}
            >
              <Text style={styles.skipText}>Continue as Guest →</Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#060403',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 20,
  },
  centerHero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 22,
    paddingBottom: 20,
  },
  centerHeroCompact: {
    paddingTop: 10,
    paddingBottom: 12,
  },
  logoImage: {
    marginBottom: 22,
  },
  heroText: {
    fontSize: 33,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 39,
    letterSpacing: -0.6,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  heroTextCompact: {
    fontSize: 28,
    lineHeight: 34,
  },
  heroSubtext: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.86)',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
    paddingHorizontal: 14,
  },
  buttonGroup: {
    width: '100%',
    gap: 11,
  },
  signUpBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  signUpText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  loginBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.36)',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  skipBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  skipText: {
    color: '#FDE68A',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
