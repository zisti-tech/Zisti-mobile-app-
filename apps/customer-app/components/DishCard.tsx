import React, { useRef } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MenuItem, formatINR } from '@zisti/shared';
import { VegBadge } from './VegBadge';
import { isDishAvailable } from '../utils/restaurantMenu';
import { resolveDishImageSource } from '../utils/dishImages';

interface Props {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  onPress?: () => void;
}

export const DishCard: React.FC<Props> = ({
  item,
  quantity,
  onAdd,
  onRemove,
  onPress,
}) => {
  const ctaScale = useRef(new Animated.Value(1)).current;
  const available = isDishAvailable(item);
  const hasRequiredCustomisations = Boolean(
    item.customisationGroups?.some((g) => g.required || (g.minSelections ?? 0) > 0)
  );
  const hasAnyCustomisations = Boolean(
    item.customisationGroups && item.customisationGroups.length > 0
  );
  const { source: imageSource, isLocalAsset } = resolveDishImageSource(item);

  const pulseFeedback = () => {
    ctaScale.setValue(0.94);
    Animated.timing(ctaScale, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };

  const handleAdd = () => {
    if (!available) return;
    if (hasRequiredCustomisations && onPress) {
      onPress();
      return;
    }
    pulseFeedback();
    onAdd();
  };

  const handleRemove = () => {
    pulseFeedback();
    onRemove();
  };

  return (
    <View style={[styles.container, !available && styles.containerUnavailable]}>
      <Pressable
        style={styles.detailsCol}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={onPress ? `View details for ${item.name}` : undefined}
      >
        <View style={styles.badgeLine}>
          <VegBadge isVeg={item.isVeg} size={15} />
          {typeof item.rating === 'number' && (
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={11} color="#D97706" />
              <Text style={styles.ratingValue}>{item.rating.toFixed(1)}</Text>
            </View>
          )}
          {!available && (
            <View style={styles.unavailableBadge}>
              <Text style={styles.unavailableText}>Unavailable</Text>
            </View>
          )}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.price}>{formatINR(item.price)}</Text>
        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {hasAnyCustomisations && (
          <Text style={styles.customisableHint}>Customisable</Text>
        )}
      </Pressable>

      <View style={styles.imageCol}>
        <Pressable onPress={onPress} disabled={!onPress}>
          <Image
            source={imageSource}
            style={[
              styles.image,
              isLocalAsset ? styles.localAssetImage : null,
              !available && styles.imageUnavailable,
            ]}
            resizeMode={isLocalAsset ? 'contain' : 'cover'}
          />
        </Pressable>

        <Animated.View style={[styles.buttonWrapper, { transform: [{ scale: ctaScale }] }]}>
          {!available ? (
            <View style={styles.disabledBtn}>
              <Text style={styles.disabledBtnText}>SOLD OUT</Text>
            </View>
          ) : quantity > 0 ? (
            <View style={styles.counterBox}>
              <TouchableOpacity
                onPress={handleRemove}
                style={styles.counterBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Decrease quantity of ${item.name}`}
              >
                <Text style={styles.counterBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.quantityText}>{quantity}</Text>
              <TouchableOpacity
                onPress={handleAdd}
                style={styles.counterBtn}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={`Increase quantity of ${item.name}`}
              >
                <Text style={styles.counterBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleAdd}
              style={styles.addBtn}
              activeOpacity={0.85}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${item.name} to cart`}
            >
              <Text style={styles.addBtnText}>ADD</Text>
              <Text style={styles.addPlusSign}>+</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      </View>
    </View>
  );
};

export const DishCardSkeleton: React.FC = () => (
  <View style={styles.container}>
    <View style={styles.detailsCol}>
      <View style={styles.skelSmall} />
      <View style={styles.skelTitle} />
      <View style={styles.skelPrice} />
      <View style={styles.skelDesc} />
    </View>
    <View style={styles.skelImg} />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 16,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  containerUnavailable: {
    opacity: 0.68,
  },
  detailsCol: {
    flex: 1,
    paddingRight: 14,
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  unavailableBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  unavailableText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 7,
    lineHeight: 21,
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  description: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 6,
    lineHeight: 18,
  },
  customisableHint: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 5,
  },
  imageCol: {
    alignItems: 'center',
    position: 'relative',
    width: 114,
    paddingBottom: 14,
  },
  image: {
    width: 114,
    height: 104,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  localAssetImage: {
    backgroundColor: '#FFFFFF',
  },
  imageUnavailable: {
    opacity: 0.55,
  },
  buttonWrapper: {
    position: 'absolute',
    bottom: 0,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  addBtn: {
    minWidth: 92,
    minHeight: 36,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  addPlusSign: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
    marginTop: -2,
  },
  counterBox: {
    minWidth: 96,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 4,
    justifyContent: 'space-between',
  },
  counterBtn: {
    minWidth: 30,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  quantityText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    paddingHorizontal: 4,
  },
  disabledBtn: {
    minWidth: 92,
    minHeight: 34,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  disabledBtnText: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '800',
  },
  skelSmall: {
    width: 56,
    height: 14,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
  },
  skelTitle: {
    width: '72%',
    height: 16,
    borderRadius: 5,
    backgroundColor: '#E2E8F0',
    marginTop: 8,
  },
  skelPrice: {
    width: 48,
    height: 14,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    marginTop: 6,
  },
  skelDesc: {
    width: '90%',
    height: 24,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
    marginTop: 8,
  },
  skelImg: {
    width: 114,
    height: 104,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
  },
});
