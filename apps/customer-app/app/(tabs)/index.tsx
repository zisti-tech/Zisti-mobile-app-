import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FOOD_CATEGORIES } from '@zisti/shared';
import { useCatalogueStore } from '../../store/catalogueStore';
import { RestaurantCard } from '../../components/RestaurantCard';
import { FloatingCartBar } from '../../components/FloatingCartBar';
import { AppSidebar } from '../../components/AppSidebar';
import {
  PackagesCoverflowCarousel,
  PackageCarouselItem,
} from '../../components/PackagesCoverflowCarousel';
import { CategoryCarousel } from '../../components/CategoryCarousel';
import { PromoHeroBanner } from '../../components/PromoHeroBanner';
import { useRewardsStore } from '../../store/rewardsStore';
import { useAuthStore } from '../../store/authStore';

const PACKAGE_CAROUSEL_ITEMS: PackageCarouselItem[] = [
  {
    key: 'monthly',
    title: 'Monthly\nLunch Box',
    tag: 'Save 20%',
    icon: 'calendar-outline',
    route: '/packages/monthly-lunch',
    tint: '#FEF2F2',
    color: COLORS.primary,
    image: require('../../assets/packages/monthly-lunch.jpg'),
    fallbackBg: '#3B2314',
  },
  {
    key: 'party',
    title: 'Mini\nParty Box',
    tag: '10–20 Guests',
    icon: 'people-outline',
    route: '/packages/mini-party',
    tint: '#FFF7ED',
    color: '#EA580C',
    image: require('../../assets/packages/mini-party.jpg'),
    fallbackBg: '#3D2210',
  },
  {
    key: 'mealpass',
    title: 'Meal Pass\nWallet',
    tag: '+10% Extra',
    icon: 'wallet-outline',
    route: '/meal-pass',
    tint: '#ECFDF5',
    color: '#059669',
    image: require('../../assets/packages/meal-pass.jpg'),
    fallbackBg: '#1B2E24',
  },
  {
    key: 'school',
    title: 'School &\nOffice Box',
    tag: 'Daily / Bulk',
    icon: 'briefcase-outline',
    route: '/packages/school-office',
    tint: '#EFF6FF',
    color: '#2563EB',
    image: require('../../assets/packages/school-office.jpg'),
    fallbackBg: '#262930',
  },
  {
    key: 'sunday',
    title: 'Sunday\nwith Zisti',
    tag: 'Family of 4',
    icon: 'sunny-outline',
    route: '/packages/sunday-zisti',
    tint: '#FEFCE8',
    color: '#CA8A04',
    image: require('../../assets/packages/sunday-zisti.jpg'),
    fallbackBg: '#3A2612',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { user, isAuthenticated } = useAuthStore();
  const customerId = !isAuthenticated || user?.isGuest ? 'cust-101' : user?.id || 'cust-101';
  const cards = useRewardsStore(
    (s) => s.cardsByCustomer[customerId] ?? s.cardsByCustomer['cust-101']
  );
  const currentCard =
    cards?.find((c) => c.status === 'LOCKED' || c.status === 'READY_TO_SCRATCH') ||
    cards?.[cards.length - 1];

  const {
    restaurants,
    isLoading: isCatalogueLoading,
    error: catalogueError,
    loadRestaurants,
  } = useCatalogueStore();

  useEffect(() => {
    void loadRestaurants();
  }, [loadRestaurants]);

  const filteredRestaurants = restaurants.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.cuisines.some((c) => c.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategory
      ? r.cuisines.some((c) => c.toLowerCase().includes(selectedCategory.toLowerCase())) ||
        r.menuItems.some(
          (m) =>
            m.name.toLowerCase().includes(selectedCategory.toLowerCase()) ||
            m.category.toLowerCase().includes(selectedCategory.toLowerCase())
        )
      : true;

    return matchesSearch && matchesCategory;
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* Header: Menu Button + Delivery Address */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuBtn}
          onPress={() => setSidebarOpen(true)}
          accessibilityLabel="Open navigation sidebar"
        >
          <Ionicons name="menu" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.locationContainer}>
          <Ionicons name="location" size={20} color={COLORS.primary} />
          <View style={styles.locationTextWrapper}>
            <View style={styles.locationTitleRow}>
              <Text style={styles.deliveryToLabel}>Delivery to</Text>
              <Ionicons name="chevron-down" size={14} color={COLORS.textPrimary} style={{ marginLeft: 3 }} />
            </View>
            <Text style={styles.locationAddress} numberOfLines={1}>
              HSR Layout, Bangalore
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.profileBtn}
          onPress={() => router.push('/(tabs)/profile')}
        >
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&q=80',
            }}
            style={styles.avatar}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} style={styles.searchIcon} />
          <TextInput
            placeholder="Search for restaurants or dishes..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Upgraded Editorial Promotional Hero Banner */}
        <PromoHeroBanner onSelectOffer={(targetRoute) => router.push(targetRoute as any)} />

        {/* Scratch & Win Progress Banner */}
        <TouchableOpacity
          style={styles.scratchBanner}
          activeOpacity={0.9}
          onPress={() => router.push('/rewards')}
        >
          <View style={styles.scratchLeft}>
            <Image
              source={require('../../assets/zisti-logo.png')}
              style={styles.scratchIconBox}
              resizeMode="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.scratchTitle}>
                {currentCard && isAuthenticated && !user?.isGuest
                  ? `Scratch & Win (${currentCard.piecesUnlocked}/4 Orders)`
                  : 'Scratch & Win'}
              </Text>
              <Text style={styles.scratchSub} numberOfLines={1}>
                {!isAuthenticated || user?.isGuest
                  ? 'Sign in and place ₹200+ orders to unlock rewards'
                  : currentCard
                  ? currentCard.status === 'READY_TO_SCRATCH'
                    ? 'Puzzle complete! Tap to scratch & win'
                    : `${4 - currentCard.piecesUnlocked} more ₹200+ order(s) to unlock`
                  : 'Order ₹200+ to start unlocking puzzle pieces'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B45309" />
        </TouchableOpacity>

        {/* Special Food Packages & Meal Pass 3D Coverflow Carousel */}
        <PackagesCoverflowCarousel
          items={PACKAGE_CAROUSEL_ITEMS}
          onSelect={(pkg) => router.push(pkg.route as any)}
          onOpenMenu={() => setSidebarOpen(true)}
        />

        {/* 3D Floating Food Categories */}
        <CategoryCarousel
          categories={FOOD_CATEGORIES}
          selectedCategory={selectedCategory}
          onSelectCategory={(catName) =>
            setSelectedCategory((prev) => (prev === catName ? null : catName))
          }
        />

        {/* Top Restaurants Header */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Top Restaurants</Text>
          <TouchableOpacity onPress={() => setSelectedCategory(null)}>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>

        {/* Restaurant Cards */}
        {isCatalogueLoading && restaurants.length === 0 ? (
          <View style={styles.emptyFilterCard}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.emptyFilterTitle}>Loading restaurants...</Text>
          </View>
        ) : catalogueError && restaurants.length === 0 ? (
          <View style={styles.emptyFilterCard}>
            <Ionicons name="cloud-offline-outline" size={26} color={COLORS.primary} />
            <Text style={styles.emptyFilterTitle}>Unable to load restaurants</Text>
            <Text style={styles.emptyFilterSub}>{catalogueError}</Text>
            <TouchableOpacity
              style={styles.resetFilterBtn}
              onPress={() => void loadRestaurants(true)}
            >
              <Text style={styles.resetFilterText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRestaurants.length > 0 ? (
          filteredRestaurants.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              onPress={() => router.push(`/restaurant/${restaurant.id}`)}
            />
          ))
        ) : (
          <View style={styles.emptyFilterCard}>
            <Ionicons name="restaurant-outline" size={26} color={COLORS.textMuted} />
            <Text style={styles.emptyFilterTitle}>No matching restaurants</Text>
            <Text style={styles.emptyFilterSub}>
              No restaurants matched your current search or category filter.
            </Text>
            <TouchableOpacity
              style={styles.resetFilterBtn}
              onPress={() => {
                setSelectedCategory(null);
                setSearchQuery('');
              }}
            >
              <Text style={styles.resetFilterText}>Show All Restaurants</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Floating Bottom Cart Bar */}
      <FloatingCartBar />

      {/* Sidebar Drawer */}
      <AppSidebar visible={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  menuBtn: {
    padding: 6,
    marginRight: 8,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationTextWrapper: {
    marginLeft: 8,
  },
  locationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deliveryToLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  locationAddress: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  profileBtn: {
    padding: 2,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  scratchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 18,
  },
  scratchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  scratchIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  scratchTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#92400E',
  },
  scratchSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#B45309',
    marginTop: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyFilterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  emptyFilterTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 8,
  },
  emptyFilterSub: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  resetFilterBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
