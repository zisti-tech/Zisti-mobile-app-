import { Platform } from 'react-native';

export const RESTAURANT_COLORS = {
  background: '#F7F5F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F0EA',
  textPrimary: '#171717',
  textSecondary: '#777777',
  textMuted: '#9A9A9A',
  accent: '#E83B45',
  accentSoft: '#FDECEE',
  accentBorder: '#FAD1D4',
  success: '#15966A',
  successSoft: '#E7F6F0',
  successBorder: '#BFE6D6',
  warning: '#E59A24',
  warningSoft: '#FDF4E3',
  warningBorder: '#F7DFB0',
  error: '#D9363E',
  errorSoft: '#FCEAEB',
  errorBorder: '#F6C4C7',
  border: '#EAE6DF',
  borderStrong: '#DDD7CE',
  white: '#FFFFFF',
} as const;

export const RESTAURANT_SPACING = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  screen: 20,
  lg: 24,
  xl: 32,
} as const;

export const RESTAURANT_RADII = {
  sm: 8,
  md: 12,
  button: 14,
  card: 18,
  cardLg: 20,
  pill: 999,
} as const;

export const RESTAURANT_TYPOGRAPHY = {
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800' as const,
    color: RESTAURANT_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700' as const,
    color: RESTAURANT_COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  cardTitle: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '700' as const,
    color: RESTAURANT_COLORS.textPrimary,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as const,
    color: RESTAURANT_COLORS.textPrimary,
  },
  secondary: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
    color: RESTAURANT_COLORS.textSecondary,
  },
  caption: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600' as const,
    color: RESTAURANT_COLORS.textSecondary,
  },
  metricHero: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800' as const,
    color: RESTAURANT_COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  metric: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800' as const,
    color: RESTAURANT_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
} as const;

export const RESTAURANT_SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: '#171717',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),
} as const;

export const TOUCH_TARGET_MIN = 48;
