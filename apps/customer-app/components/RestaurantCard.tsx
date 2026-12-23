import React, { useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, Restaurant, formatINR } from '@zisti/shared';
import { getRestaurantAvailability } from '../utils/restaurantMenu';

interface Props {
  restaurant: Restaurant;
  onPress: () => void;
  isOpenOverride?: boolean;
}

export const RestaurantCard: React.FC<Props> = ({
  restaurant,
  onPress,
  isOpenOverride,
}) => {
  const pressScale = useRef(new Animated.Value(1)).current;
  const availability = getRestaurantAvailability(restaurant, isOpenOverride);
  const isExplicitlyClosed = availability.isOpen === false;

  const animatePress = (toValue: number) => {
    Animated.timing(pressScale, {
      toValue,
      duration: 160,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[styles.cardOuter, { transform: [{ scale: pressScale }] }]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => animatePress(0.982)}
        onPressOut={() => animatePress(1)}
        style={[styles.card, isExplicitlyClosed && styles.cardClosed]}
        accessibilityRole="button"
        accessibilityLabel={`${restaurant.name}, rated ${restaurant.rating.toFixed(1)}, ${availability.detailStatusLabel}`}
      >
        {/* Restaurant Cover Photo */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: restaurant.imageUrl }}
            style={[styles.image, isExplicitlyClosed && styles.imageClosed]}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(15,23,42,0.12)', 'rgba(15,23,42,0)', 'rgba(15,23,42,0.78)']}
            locations={[0, 0.42, 1]}
            style={styles.imageGradient}
            pointerEvents="none"
          />

          {/* Top Badges: Pure Veg + Neutral Availability / Open-Closed Status */}
          <View style={styles.topBadgeRow}>
            {restaurant.isPureVeg ? (
              <View style={styles.pureVegBadge}>
                <Ionicons name="leaf" size={11} color="#15803D" />
                <Text style={styles.pureVegText}>PURE VEG</Text>
              </View>
            ) : (
              <View />
            )}

            <View
              style={[
                styles.statusBadge,
                isExplicitlyClosed ? styles.statusBadgeClosed : styles.statusBadgeOpen,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      availability.isOpen === true
                        ? '#22C55E'
                        : availability.isOpen === false
                          ? '#F87171'
                          : '#94A3B8',
                  },
                ]}
              />
              <Text style={styles.statusText}>{availability.statusLabel}</Text>
            </View>
          </View>

          {/* Bottom Image Overlay: Genuine Featured Offer + ETA */}
          <View style={styles.bottomImageRow}>
            {restaurant.featuredOffer ? (
              <View style={styles.offerBadge}>
                <Ionicons name="pricetag" size={11} color="#FFFFFF" style={{ marginRight: 5 }} />
                <Text style={styles.offerText} numberOfLines={1}>
                  {restaurant.featuredOffer}
                </Text>
              </View>
            ) : (
              <View />
            )}

            <View style={styles.etaBadge}>
              <Ionicons name="time-outline" size={12} color="#0F172A" />
              <Text style={styles.etaText}>{restaurant.deliveryTimeMins}</Text>
            </View>
          </View>
        </View>

        {/* Card Content */}
        <View style={styles.infoContainer}>
          <View style={styles.rowBetween}>
            <Text style={styles.name} numberOfLines={1}>
              {restaurant.name}
            </Text>

            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={12} color="#FFFFFF" />
              <Text style={styles.ratingText}>{restaurant.rating.toFixed(1)}</Text>
              {restaurant.ratingCount ? (
                <Text style={styles.ratingCountText}> ({restaurant.ratingCount})</Text>
              ) : null}
            </View>
          </View>

          <Text style={styles.cuisines} numberOfLines={1}>
            {restaurant.cuisines.join(' • ')}
          </Text>

          <View style={styles.metaFooter}>
            <View style={styles.metaGroup}>
              {restaurant.priceForTwo > 0 ? (
                <Text style={styles.metaStrong}>
                  {formatINR(restaurant.priceForTwo)} for two
                </Text>
              ) : null}
              {restaurant.address?.area ? (
                <>
                  <Text style={styles.dotSeparator}>•</Text>
                  <Text style={styles.metaMuted} numberOfLines={1}>
                    {restaurant.address.area}
                  </Text>
                </>
              ) : null}
            </View>

            {typeof restaurant.freeDeliveryThreshold === 'number' && (
              <View style={styles.freeDeliveryPill}>
                <Ionicons name="bicycle-outline" size={12} color={COLORS.primary} />
                <Text style={styles.freeDeliveryText}>
                  Free delivery above {formatINR(restaurant.freeDeliveryThreshold)}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
};

export const RestaurantCardSkeleton: React.FC = () => (
  <View style={styles.skeletonCard}>
    <View style={styles.skeletonImage} />
    <View style={styles.infoContainer}>
      <View style={styles.skeletonLineWide} />
      <View style={styles.skeletonLineMid} />
      <View style={styles.skeletonLineShort} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  cardOuter: {
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardClosed: {
    opacity: 0.8,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 174,
    backgroundColor: '#F1F5F9',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageClosed: {
    opacity: 0.65,
  },
  imageGradient: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  topBadgeRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pureVegBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pureVegText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeOpen: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  statusBadgeClosed: {
    backgroundColor: 'rgba(127, 29, 29, 0.88)',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  bottomImageRow: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  offerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: '66%',
  },
  offerText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  etaText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '700',
  },
  infoContainer: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 3,
  },
  ratingCountText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 10.5,
    fontWeight: '600',
  },
  cuisines: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 4,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  metaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  metaStrong: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: COLORS.textMuted,
  },
  metaMuted: {
    fontSize: 12,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  freeDeliveryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  freeDeliveryText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  skeletonImage: {
    width: '100%',
    height: 174,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineWide: {
    width: '62%',
    height: 16,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  skeletonLineMid: {
    width: '48%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    marginTop: 8,
  },
  skeletonLineShort: {
    width: '35%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    marginTop: 10,
  },
});
