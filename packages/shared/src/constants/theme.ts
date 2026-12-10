export const COLORS = {
  primary: '#E23744',
  primaryDark: '#B91C1C',
  primaryLight: '#FFF1F2',
  primaryBorder: '#FECDD3',

  success: '#16A34A',
  successDark: '#15803D',
  successLight: '#DCFCE7',
  successBorder: '#BBF7D0',

  warning: '#D97706',
  warningLight: '#FEF3C7',

  vegGreen: '#267E3E',
  nonVegRed: '#E23744',

  starGold: '#F59E0B',

  // Neutrals
  white: '#FFFFFF',
  black: '#000000',
  background: '#F8F9FA',
  cardBackground: '#FFFFFF',
  cardBorder: '#EEEEEE',
  divider: '#F1F1F1',

  textPrimary: '#1F2937',
  textSecondary: '#4B5563',
  textMuted: '#9CA3AF',
  textLight: '#D1D5DB',

  // Interactive
  buttonDisabled: '#E5E7EB',
  textDisabled: '#9CA3AF',
} as const;

export const TYPOGRAPHY = {
  fontSizes: {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    heading: 28,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
  },
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  modal: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  bottomBar: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 6,
  },
} as const;

export const RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  round: 9999,
} as const;
