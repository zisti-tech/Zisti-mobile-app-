import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';

export interface GoogleAuthConfig {
  webClientId: string;
  androidClientId: string;
  iosClientId: string;
  isConfigured: boolean;
}

export interface AppleAuthConfig {
  mode: 'native' | 'web';
  serviceId: string;
  redirectUri: string;
  isConfigured: boolean;
}

export type AppleClientFlowResult =
  | {
      status: 'success';
      identityToken: string;
      rawNonce: string;
      fullName?: string;
    }
  | { status: 'cancelled' }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export function getGoogleAuthConfig(platform: string = Platform.OS): GoogleAuthConfig {
  const webClientId = (
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
    ''
  ).trim();
  const androidClientId = (process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '').trim();
  const iosClientId = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '').trim();

  let isConfigured = false;
  if (platform === 'android') {
    isConfigured = Boolean(androidClientId || webClientId);
  } else if (platform === 'ios') {
    isConfigured = Boolean(iosClientId || webClientId);
  } else {
    isConfigured = Boolean(webClientId);
  }

  return {
    webClientId,
    androidClientId,
    iosClientId,
    isConfigured,
  };
}

export function getAppleAuthConfig(platform: string = Platform.OS): AppleAuthConfig {
  const serviceId = (
    process.env.EXPO_PUBLIC_APPLE_SERVICE_ID ||
    process.env.EXPO_PUBLIC_APPLE_CLIENT_ID ||
    ''
  ).trim();
  const redirectUri = (process.env.EXPO_PUBLIC_APPLE_REDIRECT_URI || '').trim();

  if (platform === 'ios') {
    return {
      mode: 'native',
      serviceId,
      redirectUri,
      isConfigured: true,
    };
  }

  return {
    mode: 'web',
    serviceId,
    redirectUri,
    isConfigured: Boolean(serviceId && redirectUri),
  };
}

export async function generateAppleNonce(): Promise<{
  rawNonce: string;
  hashedNonce: string;
}> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  const rawNonce = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );
  return { rawNonce, hashedNonce };
}

export async function signInWithAppleNative(): Promise<AppleClientFlowResult> {
  if (Platform.OS !== 'ios') {
    return {
      status: 'unavailable',
      message: 'Native Apple Sign-In is only available on iOS devices.',
    };
  }

  const available = await AppleAuthentication.isAvailableAsync().catch(() => false);
  if (!available) {
    return {
      status: 'unavailable',
      message: 'Apple Sign-In is not available on this iOS device.',
    };
  }

  try {
    const { rawNonce, hashedNonce } = await generateAppleNonce();
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      return {
        status: 'error',
        message: 'Apple Sign-In did not return a valid identity token.',
      };
    }

    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
      .filter(Boolean)
      .join(' ')
      .trim();

    return {
      status: 'success',
      identityToken: credential.identityToken,
      rawNonce,
      ...(fullName ? { fullName } : {}),
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED') {
      return { status: 'cancelled' };
    }
    return {
      status: 'error',
      message:
        err instanceof Error && err.message
          ? err.message
          : 'Apple Sign-In failed. Please try again.',
    };
  }
}

export async function signInWithAppleAndroidWeb(): Promise<AppleClientFlowResult> {
  const cfg = getAppleAuthConfig('android');
  if (!cfg.isConfigured) {
    return {
      status: 'unavailable',
      message:
        'Apple Sign-In on Android requires Apple Service ID and redirect URI configuration.',
    };
  }

  try {
    const { rawNonce, hashedNonce } = await generateAppleNonce();
    const state = rawNonce.slice(0, 16);
    const params = new URLSearchParams({
      client_id: cfg.serviceId,
      redirect_uri: cfg.redirectUri,
      response_type: 'id_token',
      response_mode: 'fragment',
      scope: 'name email',
      nonce: hashedNonce,
      state,
    });
    const authUrl = `https://appleid.apple.com/auth/authorize?${params.toString()}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, cfg.redirectUri);

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { status: 'cancelled' };
    }
    if (result.type !== 'success' || !result.url) {
      return {
        status: 'error',
        message: 'Apple Sign-In did not complete. Please try again.',
      };
    }

    const fragment = result.url.includes('#')
      ? result.url.split('#')[1]
      : result.url.includes('?')
        ? result.url.split('?')[1]
        : '';
    const parsed = new URLSearchParams(fragment);
    const returnedState = parsed.get('state');
    const idToken = parsed.get('id_token');
    const errParam = parsed.get('error');

    if (errParam === 'user_cancelled_authorize') {
      return { status: 'cancelled' };
    }
    if (errParam) {
      return {
        status: 'error',
        message: `Apple Sign-In failed (${errParam}).`,
      };
    }
    if (!idToken || (returnedState && returnedState !== state)) {
      return {
        status: 'error',
        message: 'Invalid Apple OAuth callback response.',
      };
    }

    return {
      status: 'success',
      identityToken: idToken,
      rawNonce,
    };
  } catch (err: unknown) {
    return {
      status: 'error',
      message:
        err instanceof Error && err.message
          ? err.message
          : 'Unable to complete Apple Sign-In.',
    };
  }
}
