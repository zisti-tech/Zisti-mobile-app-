import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, formatINR } from '@zisti/shared';
import { useCartStore } from '../store/cartStore';

interface Props {
  respectBottomInset?: boolean;
}

export const FloatingCartBar: React.FC<Props> = ({ respectBottomInset = false }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const items = useCartStore((state) => state.items);
  const getBill = useCartStore((state) => state.getBill);

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
  if (totalQuantity === 0) return null;

  const bill = getBill();
  const bottomOffset = respectBottomInset ? Math.max(insets.bottom, 12) + 10 : 14;

  return (
    <View style={[styles.container, { bottom: bottomOffset }]}>
      <TouchableOpacity
        style={styles.bar}
        activeOpacity={0.9}
        onPress={() => router.push('/cart')}
      >
        <View>
          <Text style={styles.itemCount}>
            {totalQuantity} {totalQuantity === 1 ? 'ITEM' : 'ITEMS'}
          </Text>
          <Text style={styles.totalPrice}>{formatINR(bill.grandTotal)}</Text>
        </View>

        <View style={styles.actionRow}>
          <Text style={styles.viewCartText}>View Cart</Text>
          <Ionicons name="arrow-forward" size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    zIndex: 99,
  },
  bar: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 6,
  },
  itemCount: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  totalPrice: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewCartText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
