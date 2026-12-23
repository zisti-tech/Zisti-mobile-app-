import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@zisti/shared';
import { RestaurantCard } from '../../components/RestaurantCard';
import { useCatalogueStore } from '../../store/catalogueStore';

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const {
    restaurants,
    isLoading,
    error,
    loadRestaurants,
  } = useCatalogueStore();

  useEffect(() => {
    void loadRestaurants();
  }, [loadRestaurants]);

  const searchResults = restaurants.filter((r) => {
    if (!query.trim()) return true;
    const lower = query.toLowerCase();
    return (
      r.name.toLowerCase().includes(lower) ||
      r.cuisines.some((c) => c.toLowerCase().includes(lower)) ||
      r.menuItems.some((m) => m.name.toLowerCase().includes(lower))
    );
  });

  const popularSearches = ['Biryani', 'Paneer', 'Chicken', 'Naan', 'Dosa', 'Chinese'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Search Input Bar */}
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} style={styles.searchIcon} />
          <TextInput
            placeholder="Search restaurants, cuisines, dishes..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            autoFocus={false}
          />
          {query ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Popular Tags */}
        <View style={styles.tagsContainer}>
          <Text style={styles.tagsLabel}>Popular Searches:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {popularSearches.map((tag) => (
              <TouchableOpacity
                key={tag}
                style={[styles.tagPill, query === tag && styles.tagPillActive]}
                onPress={() => setQuery(tag)}
              >
                <Text
                  style={[styles.tagText, query === tag && styles.tagTextActive]}
                >
                  {tag}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Results */}
        {isLoading && restaurants.length === 0 ? (
          <View style={{ paddingVertical: 32, alignItems: 'center', gap: 8 }}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.resultsCount}>Loading restaurants...</Text>
          </View>
        ) : error && restaurants.length === 0 ? (
          <View style={{ paddingVertical: 24, alignItems: 'center', gap: 10 }}>
            <Text style={styles.resultsCount}>{error}</Text>
            <TouchableOpacity
              style={[styles.tagPill, styles.tagPillActive]}
              onPress={() => void loadRestaurants(true)}
            >
              <Text style={[styles.tagText, styles.tagTextActive]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.resultsCount}>
              {searchResults.length}{' '}
              {searchResults.length === 1 ? 'restaurant found' : 'restaurants found'}
            </Text>

            {searchResults.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                onPress={() => router.push(`/restaurant/${restaurant.id}`)}
              />
            ))}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  scrollContent: {
    padding: 16,
  },
  tagsContainer: {
    marginBottom: 16,
  },
  tagsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  tagPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
  },
  tagPillActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  tagText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  tagTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  resultsCount: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
});
