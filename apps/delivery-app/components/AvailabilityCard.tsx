import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DELIVERY_THEME } from '../utils/deliveryUiHelpers';

interface Props {
  isOnline: boolean;
  canGoOnline: boolean;
  restrictionReason?: string;
  onToggle: () => void;
}

export const AvailabilityCard: React.FC<Props> = ({
  isOnline,
  canGoOnline,
  restrictionReason,
  onToggle,
}) => {
  const pulseAnim = useRef(new Animated.Value(isOnline ? 1 : 0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) {
          pulseAnim.setValue(isOnline ? 1 : 0);
          return;
        }
        Animated.timing(pulseAnim, {
          toValue: isOnline ? 1 : 0,
          duration: 220,
          useNativeDriver: false,
        }).start();
      })
      .catch(() => {
        pulseAnim.setValue(isOnline ? 1 : 0);
      });
  }, [isOnline, pulseAnim]);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.statusGroup}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: isOnline
                  ? DELIVERY_THEME.success
                  : DELIVERY_THEME.error,
              },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {isOnline ? 'You are Online' : 'You are Offline'}
            </Text>
            <Text style={styles.statusSub}>
              {!canGoOnline
                ? restrictionReason || 'Account approval is required before going online.'
                : isOnline
                ? 'Ready to receive nearby delivery requests'
                : 'Go online to start receiving delivery offers'}
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.toggleBtn,
          isOnline ? styles.onlineBtn : styles.offlineBtn,
          !canGoOnline && styles.disabledBtn,
        ]}
        activeOpacity={0.88}
        onPress={onToggle}
      >
        <Ionicons
          name="power"
          size={18}
          color="#FFFFFF"
          style={{ marginRight: 8 }}
        />
        <Text style={styles.toggleBtnText}>
          {isOnline ? 'Go Offline' : 'Go Online'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DELIVERY_THEME.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: DELIVERY_THEME.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: 10,
  },
  statusDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    marginTop: 5,
  },
  statusTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DELIVERY_THEME.textPrimary,
  },
  statusSub: {
    fontSize: 12.5,
    color: DELIVERY_THEME.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
  },
  onlineBtn: {
    backgroundColor: DELIVERY_THEME.textPrimary,
  },
  offlineBtn: {
    backgroundColor: DELIVERY_THEME.success,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  toggleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
