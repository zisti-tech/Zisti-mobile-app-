import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, MenuItem, formatINR } from '@zisti/shared';
import { VegBadge } from './VegBadge';

interface Props {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
}

export const DishCard: React.FC<Props> = ({ item, quantity, onAdd, onRemove }) => {
  return (
    <View style={styles.container}>
      <View style={styles.detailsCol}>
        <VegBadge isVeg={item.isVeg} size={15} />
        <Text style={styles.title}>{item.name}</Text>
        <Text style={styles.price}>{formatINR(item.price)}</Text>
        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
      </View>

      <View style={styles.imageCol}>
        <Image
          source={{ uri: item.imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />

        <View style={styles.buttonWrapper}>
          {quantity > 0 ? (
            <View style={styles.counterBox}>
              <TouchableOpacity
                onPress={onRemove}
                style={styles.counterBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.counterBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.quantityText}>{quantity}</Text>
              <TouchableOpacity
                onPress={onAdd}
                style={styles.counterBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.counterBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={onAdd}
              style={styles.addBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.addBtnText}>ADD</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  detailsCol: {
    flex: 1,
    paddingRight: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  price: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  description: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 6,
    lineHeight: 18,
  },
  imageCol: {
    alignItems: 'center',
    position: 'relative',
    width: 110,
  },
  image: {
    width: 110,
    height: 100,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
  },
  buttonWrapper: {
    position: 'absolute',
    bottom: -10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  addBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    minWidth: 84,
    justifyContent: 'space-between',
  },
  counterBtn: {
    paddingHorizontal: 6,
  },
  counterBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  quantityText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
});
