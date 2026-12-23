import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../../theme/tokens';
import { Card } from './Card';
import { SecondaryButton } from './SecondaryButton';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'cube-outline',
  title,
  description,
  actionLabel,
  onActionPress,
  style,
}) => {
  return (
    <Card style={[styles.card, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={26} color={RESTAURANT_COLORS.textSecondary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onActionPress ? (
        <SecondaryButton
          label={actionLabel}
          onPress={onActionPress}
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
    gap: RESTAURANT_SPACING.xs,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: RESTAURANT_SPACING.xxs,
  },
  title: {
    ...RESTAURANT_TYPOGRAPHY.cardTitle,
    textAlign: 'center',
  },
  description: {
    ...RESTAURANT_TYPOGRAPHY.secondary,
    textAlign: 'center',
  },
  button: {
    marginTop: RESTAURANT_SPACING.xs,
  },
});
