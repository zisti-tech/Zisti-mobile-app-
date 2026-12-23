import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import {
  RESTAURANT_COLORS,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
} from '../../theme/tokens';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  rightElement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  rightElement,
  style,
}) => {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.textCol}>
        <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightElement}

      {actionLabel && onActionPress ? (
        <TouchableOpacity
          onPress={onActionPress}
          activeOpacity={0.75}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: RESTAURANT_SPACING.sm,
  },
  textCol: {
    flex: 1,
  },
  subtitle: {
    ...RESTAURANT_TYPOGRAPHY.caption,
    marginTop: 2,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.accent,
  },
});
