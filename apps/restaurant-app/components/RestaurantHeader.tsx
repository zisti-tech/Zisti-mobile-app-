import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
} from '../theme/tokens';
import { useRestaurantStore } from '../store/restaurantStore';
import { StatusBadge } from './ui/StatusBadge';

interface Props {
  onOpenMenu: () => void;
  subtitle?: string;
}

export const RestaurantHeader: React.FC<Props> = ({ onOpenMenu, subtitle }) => {
  const partner = useRestaurantStore((s) => s.partner);
  const toggleOnline = useRestaurantStore((s) => s.toggleOnline);

  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.menuBtn}
        onPress={onOpenMenu}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Open restaurant menu"
      >
        <Ionicons name="menu" size={22} color={RESTAURANT_COLORS.textPrimary} />
      </TouchableOpacity>

      <Image source={{ uri: partner.avatarUrl }} style={styles.avatar} />

      <View style={styles.infoCol}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {partner.name}
          </Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Zisti</Text>
          </View>
        </View>
        <Text style={styles.subText} numberOfLines={1}>
          {subtitle || `ID: ${partner.id} • ${partner.area}`}
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={toggleOnline}
        accessibilityRole="switch"
        accessibilityState={{ checked: partner.isOnline }}
        accessibilityLabel={`Outlet status ${partner.isOnline ? 'Online' : 'Offline'}`}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      >
        <StatusBadge
          label={partner.isOnline ? 'Online' : 'Offline'}
          tone={partner.isOnline ? 'success' : 'error'}
          showDot
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.md,
    paddingVertical: 10,
    backgroundColor: RESTAURANT_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: RESTAURANT_COLORS.accentBorder,
  },
  infoCol: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontSize: 15.5,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
    flexShrink: 1,
  },
  brandTag: {
    backgroundColor: RESTAURANT_COLORS.accent,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  brandTagText: {
    color: RESTAURANT_COLORS.white,
    fontSize: 9.5,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  subText: {
    fontSize: 11.5,
    color: RESTAURANT_COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
});
