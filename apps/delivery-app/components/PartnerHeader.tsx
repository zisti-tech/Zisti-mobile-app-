import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  DELIVERY_THEME,
  getGreetingForHour,
  getPartnerInitials,
} from '../utils/deliveryUiHelpers';

interface Props {
  partnerName?: string | null;
  partnerId?: string | null;
  avatarUrl?: string | null;
}

export const PartnerHeader: React.FC<Props> = ({
  partnerName,
  partnerId,
  avatarUrl,
}) => {
  const greeting = getGreetingForHour();
  const displayName = partnerName?.trim() || 'Delivery Partner';

  return (
    <View style={styles.container}>
      <View style={styles.leftCol}>
        <Text style={styles.greeting}>{greeting},</Text>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        {partnerId ? (
          <Text style={styles.partnerId}>ID: {partnerId}</Text>
        ) : null}
      </View>

      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={styles.initialsCircle}>
          <Text style={styles.initialsText}>{getPartnerInitials(partnerName)}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: DELIVERY_THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: DELIVERY_THEME.border,
  },
  leftCol: {
    flex: 1,
    paddingRight: 12,
  },
  greeting: {
    fontSize: 12.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
    marginTop: 1,
  },
  partnerId: {
    fontSize: 11.5,
    fontWeight: '600',
    color: DELIVERY_THEME.textSecondary,
    marginTop: 2,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: DELIVERY_THEME.primary,
  },
  initialsCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 16,
    fontWeight: '800',
    color: DELIVERY_THEME.primary,
  },
});
