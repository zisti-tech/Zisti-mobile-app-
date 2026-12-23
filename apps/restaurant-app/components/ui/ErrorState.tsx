import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../../theme/tokens';
import { Card } from './Card';
import { PrimaryButton } from './PrimaryButton';

interface ErrorStateProps {
  title?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  retryLabel = 'Try Again',
  onRetry,
  style,
}) => {
  return (
    <Card style={[styles.card, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name="alert-circle-outline" size={26} color={RESTAURANT_COLORS.error} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <PrimaryButton
          label={retryLabel}
          onPress={onRetry}
          style={styles.button}
        />
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: RESTAURANT_SPACING.lg,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    borderColor: RESTAURANT_COLORS.errorBorder,
    gap: RESTAURANT_SPACING.xs,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: RESTAURANT_COLORS.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: RESTAURANT_SPACING.xxs,
  },
  title: {
    ...RESTAURANT_TYPOGRAPHY.cardTitle,
    textAlign: 'center',
  },
  message: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    textAlign: 'center',
  },
  button: {
    marginTop: RESTAURANT_SPACING.xs,
    alignSelf: 'stretch',
  },
});
