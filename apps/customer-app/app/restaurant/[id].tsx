import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, MOCK_RESTAURANTS } from '@zisti/shared';
import { DishCard } from '../../components/DishCard';
import { FloatingCartBar } from '../../components/FloatingCartBar';
import { useCartStore } from '../../store/cartStore';

export default function RestaurantMenuScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const restaurant =
    MOCK_RESTAURANTS.find((r) => r.id === id) || MOCK_RESTAURANTS[0];

  const [activeTab, setActiveTab] = useState<'Menu' | 'Reviews' | 'Info'>('Menu');
  const [vegOnly, setVegOnly] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  const { addItem, removeItem, getItemQuantity } = useCartStore();

  const filteredItems = restaurant.menuItems.filter((item) => {
    if (vegOnly) return item.isVeg;
    return true;
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Hero Header Image with Controls */}
        <View style={styles.heroContainer}>
          <Image
            source={{ uri: restaurant.imageUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.overlay} />

          {/* Top Bar Actions */}
          <View style={[styles.navBar, { top: Math.max(insets.top, 20) + 8 }]}>
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.navRightGroup}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => setIsFavorite(!isFavorite)}
              >
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorite ? COLORS.primary : '#FFFFFF'}
                />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.circleBtn, { marginLeft: 10 }]}>
                <Ionicons name="share-social-outline" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Restaurant Card Overlay */}
          <View style={styles.restaurantCardOverlay}>
            <Text style={styles.restaurantName}>{restaurant.name}</Text>
            <Text style={styles.tagline}>{restaurant.tagline}</Text>

            <View style={styles.statsRow}>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={12} color="#FFFFFF" />
                <Text style={styles.ratingText}>{restaurant.rating.toFixed(1)}</Text>
                <Text style={styles.ratingCount}> ({restaurant.ratingCount})</Text>
              </View>

              <Text style={styles.dotSeparator}>•</Text>
              <View style={styles.timeBadge}>
                <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
                <Text style={styles.timeText}>{restaurant.deliveryTimeMins}</Text>
              </View>

              <Text style={styles.dotSeparator}>•</Text>
              <Text style={styles.freeDelText}>Free delivery above ₹199</Text>
            </View>
          </View>
        </View>

        {/* Content Body */}
        <View style={styles.contentBody}>
          {/* Navigation Tabs */}
          <View style={styles.tabContainer}>
            {(['Menu', 'Reviews', 'Info'] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tabButton, activeTab === tab && styles.activeTabButton]}
                onPress={() => setActiveTab(tab)}
              >
                <Text
                  style={[styles.tabText, activeTab === tab && styles.activeTabText]}
                >
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === 'Menu' && (
            <>
              {/* Veg / Non-Veg Toggle Filter */}
              <View style={styles.filterRow}>
                <View style={styles.vegFilterLeft}>
                  <Text style={styles.vegFilterLabel}>
                    {vegOnly ? 'Pure Veg Mode' : 'Veg & Non-Veg'}
                  </Text>
                  <Text style={styles.vegFilterSub}>
                    {vegOnly ? 'Showing only vegetarian items' : 'Showing all delicious dishes'}
                  </Text>
                </View>
                <Switch
                  value={vegOnly}
                  onValueChange={setVegOnly}
                  trackColor={{ false: '#E5E7EB', true: COLORS.successLight }}
                  thumbColor={vegOnly ? COLORS.success : '#FFFFFF'}
                />
              </View>

              {/* Recommended Header */}
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionTitle}>Recommended</Text>
                <Text style={styles.itemCountBadge}>
                  {filteredItems.length} items
                </Text>
              </View>

              {/* Dishes List */}
              {filteredItems.map((item) => (
                <DishCard
                  key={item.id}
                  item={item}
                  quantity={getItemQuantity(item.id)}
                  onAdd={() => addItem(item, restaurant)}
                  onRemove={() => removeItem(item.id)}
                />
              ))}
            </>
          )}

          {activeTab === 'Reviews' && (
            <View style={styles.infoBox}>
              <Text style={styles.infoHeading}>Customer Reviews (4.8 ★)</Text>
              <Text style={styles.infoParagraph}>
                "The Chicken Biryani has the perfect blend of spices and tender meat. Consistently delicious!" — Rahul S.
              </Text>
              <Text style={styles.infoParagraph}>
                "Fastest delivery in HSR Layout. Food arrives piping hot!" — Priya M.
              </Text>
            </View>
          )}

          {activeTab === 'Info' && (
            <View style={styles.infoBox}>
              <Text style={styles.infoHeading}>About {restaurant.name}</Text>
              <Text style={styles.infoParagraph}>
                Address: {restaurant.address.fullAddress}
              </Text>
              <Text style={styles.infoParagraph}>
                FSSAI License: 11223344556677
              </Text>
              <Text style={styles.infoParagraph}>
                Cuisines: {restaurant.cuisines.join(', ')}
              </Text>
            </View>
          )}

          <View style={{ height: 100 + insets.bottom }} />
        </View>
      </ScrollView>

      {/* Floating View Cart Bar */}
      <FloatingCartBar respectBottomInset />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flexGrow: 1,
  },
  heroContainer: {
    position: 'relative',
    height: 250,
    backgroundColor: '#000000',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  navBar: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRightGroup: {
    flexDirection: 'row',
  },
  restaurantCardOverlay: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
  },
  restaurantName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tagline: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 3,
  },
  ratingCount: {
    color: '#FFFFFF',
    fontSize: 11,
    opacity: 0.9,
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  freeDelText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  contentBody: {
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#FFFFFF',
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    marginBottom: 16,
  },
  tabButton: {
    paddingVertical: 10,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  vegFilterLeft: {
    flex: 1,
    marginRight: 10,
  },
  vegFilterLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  vegFilterSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  itemCountBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  infoBox: {
    paddingVertical: 16,
  },
  infoHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  infoParagraph: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
    lineHeight: 20,
  },
});
