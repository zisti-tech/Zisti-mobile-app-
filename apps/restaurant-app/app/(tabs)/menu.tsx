import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  LayoutAnimation,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { formatINR, MenuItem } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../components/ui';
import { RestaurantHeader } from '../../components/RestaurantHeader';
import { RestaurantSidebar } from '../../components/RestaurantSidebar';
import { VegBadge } from '../../components/VegBadge';
import {
  MenuItemEditorModal,
  MenuItemEditorValues,
} from '../../components/MenuItemEditorModal';
import { useRestaurantStore } from '../../store/restaurantStore';
import {
  extractMenuCategories,
  filterMenuItems,
} from '../../utils/menuHelpers';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function MenuManagementScreen() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const menu = useRestaurantStore((s) => s.menu);
  const isMenuLoading = useRestaurantStore((s) => s.isMenuLoading);
  const menuError = useRestaurantStore((s) => s.menuError);
  const loadMyMenu = useRestaurantStore((s) => s.loadMyMenu);
  const toggleDishAvailability = useRestaurantStore(
    (s) => s.toggleDishAvailability,
  );
  const addDish = useRestaurantStore((s) => s.addDish);
  const updateDish = useRestaurantStore((s) => s.updateDish);
  const deleteDish = useRestaurantStore((s) => s.deleteDish);

  useEffect(() => {
    void loadMyMenu();
  }, [loadMyMenu]);

  const categories = useMemo(() => extractMenuCategories(menu), [menu]);

  const filteredMenu = useMemo(
    () =>
      filterMenuItems(menu, {
        search,
        category: selectedCategory,
        vegOnly,
      }),
    [menu, search, selectedCategory, vegOnly],
  );

  const availableCount = useMemo(
    () => menu.filter((i) => i.isAvailable).length,
    [menu],
  );

  const handleSelectCategory = useCallback((cat: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedCategory(cat);
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadMyMenu();
    } finally {
      setIsRefreshing(false);
    }
  }, [loadMyMenu]);

  const openAddModal = useCallback(() => {
    setEditingItem(null);
    setModalVisible(true);
  }, []);

  const openEditModal = useCallback((item: MenuItem) => {
    setEditingItem(item);
    setModalVisible(true);
  }, []);

  const handleSaveDish = useCallback(
    async (values: MenuItemEditorValues) => {
      const res = editingItem
        ? await updateDish(editingItem.id, {
            name: values.name,
            price: values.price,
            category: values.category,
            description: values.description,
            isVeg: values.isVeg,
            isAvailable: values.isAvailable,
            ...(values.imageUrl !== undefined ? { imageUrl: values.imageUrl } : {}),
          })
        : await addDish({
            name: values.name,
            price: values.price,
            category: values.category,
            description: values.description,
            isVeg: values.isVeg,
            isAvailable: values.isAvailable,
            imageUrl: values.imageUrl,
          });

      if (!res.ok) {
        Alert.alert('Save Failed', res.message);
        return false;
      }

      setModalVisible(false);
      return true;
    },
    [editingItem, updateDish, addDish],
  );

  const handleToggleAvailability = useCallback(
    async (item: MenuItem) => {
      const res = await toggleDishAvailability(item.id);
      if (!res.ok) {
        Alert.alert('Update Failed', res.message);
      }
    },
    [toggleDishAvailability],
  );

  const handleDeleteDish = useCallback(
    (item: MenuItem) => {
      Alert.alert(
        'Delete Dish?',
        `Remove "${item.name}" from your menu? This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              const res = await deleteDish(item.id);
              if (!res.ok) {
                Alert.alert('Cannot Delete Dish', res.message);
              }
            },
          },
        ],
      );
    },
    [deleteDish],
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setSelectedCategory('All');
    setVegOnly(false);
  }, []);

  return (
    <ScreenContainer>
      <StatusBar style="dark" />
      <RestaurantHeader
        onOpenMenu={() => setSidebarOpen(true)}
        subtitle="Menu Management"
      />

      {/* Top Controls */}
      <View style={styles.toolbar}>
        <View style={styles.titleRow}>
          <View>
            <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
              Menu Catalogue
            </Text>
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>
              {availableCount} of {menu.length} items available
            </Text>
          </View>
          <PrimaryButton
            label="Add Item"
            onPress={openAddModal}
            leftIcon={
              <Ionicons name="add" size={18} color={RESTAURANT_COLORS.white} />
            }
            style={styles.addBtn}
          />
        </View>

        <View style={styles.filterRow}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search dishes or categories..."
            style={styles.searchFlex}
          />
          <TouchableOpacity
            style={[styles.vegFilterBtn, vegOnly && styles.vegFilterBtnActive]}
            activeOpacity={0.8}
            accessibilityRole="switch"
            accessibilityState={{ checked: vegOnly }}
            onPress={() => setVegOnly((v) => !v)}
          >
            <VegBadge isVeg size={13} />
            <Text
              style={[
                styles.vegFilterText,
                vegOnly && styles.vegFilterTextActive,
              ]}
            >
              Veg
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catPill, active && styles.catPillActive]}
                activeOpacity={0.8}
                onPress={() => handleSelectCategory(cat)}
              >
                <Text
                  style={[
                    styles.catPillText,
                    active && styles.catPillTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={RESTAURANT_COLORS.accent}
            colors={[RESTAURANT_COLORS.accent]}
          />
        }
      >
        {isMenuLoading && menu.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
            <ActivityIndicator size="large" color={RESTAURANT_COLORS.accent} />
            <Text style={RESTAURANT_TYPOGRAPHY.caption}>
              Loading your restaurant menu...
            </Text>
          </Card>
        ) : menuError && menu.length === 0 ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Could not load menu"
            description={menuError}
            actionLabel="Retry"
            onActionPress={() => void loadMyMenu()}
          />
        ) : filteredMenu.length === 0 ? (
          <EmptyState
            icon="restaurant-outline"
            title="No matching dishes"
            description="Adjust your search or category filters, or add a new item to your menu."
            actionLabel={
              search || selectedCategory !== 'All' || vegOnly
                ? 'Reset Filters'
                : 'Add Dish'
            }
            onActionPress={
              search || selectedCategory !== 'All' || vegOnly
                ? resetFilters
                : openAddModal
            }
          />
        ) : (
          filteredMenu.map((item) => (
            <Card key={item.id} style={styles.dishCard}>
              <View style={styles.dishTop}>
                {item.imageUrl ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.dishImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.dishImgPlaceholder}>
                    <Ionicons
                      name="fast-food-outline"
                      size={26}
                      color={RESTAURANT_COLORS.textMuted}
                    />
                  </View>
                )}

                <View style={styles.dishBody}>
                  <View style={styles.dishNameRow}>
                    <VegBadge isVeg={item.isVeg} size={13} />
                    <Text style={styles.dishName} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>

                  <Text style={styles.dishCategory}>{item.category}</Text>

                  {item.description ? (
                    <Text style={styles.dishDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}

                  <Text style={styles.dishPrice}>{formatINR(item.price)}</Text>
                </View>
              </View>

              <View style={styles.dishFooter}>
                <StatusBadge
                  label={item.isAvailable ? 'Available' : 'Out of Stock'}
                  tone={item.isAvailable ? 'success' : 'error'}
                  showDot
                />

                <View style={styles.controlsRow}>
                  <Switch
                    value={item.isAvailable}
                    onValueChange={() => void handleToggleAvailability(item)}
                    trackColor={{
                      false: RESTAURANT_COLORS.errorBorder,
                      true: RESTAURANT_COLORS.successBorder,
                    }}
                    thumbColor={
                      item.isAvailable
                        ? RESTAURANT_COLORS.success
                        : RESTAURANT_COLORS.error
                    }
                  />
                  <TouchableOpacity
                    style={styles.editBtn}
                    activeOpacity={0.8}
                    accessibilityLabel={`Edit ${item.name}`}
                    onPress={() => openEditModal(item)}
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={16}
                      color={RESTAURANT_COLORS.textPrimary}
                    />
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.editBtn, { borderColor: RESTAURANT_COLORS.errorBorder }]}
                    activeOpacity={0.8}
                    accessibilityLabel={`Delete ${item.name}`}
                    onPress={() => handleDeleteDish(item)}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={RESTAURANT_COLORS.error}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      <MenuItemEditorModal
        visible={modalVisible}
        editingItem={editingItem}
        categories={categories}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveDish}
      />

      <RestaurantSidebar
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeKey="menu"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    backgroundColor: RESTAURANT_COLORS.surface,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.sm,
    paddingBottom: RESTAURANT_SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: RESTAURANT_COLORS.border,
    gap: RESTAURANT_SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
  },
  filterRow: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.xs,
    alignItems: 'center',
  },
  searchFlex: {
    flex: 1,
  },
  vegFilterBtn: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    gap: 6,
  },
  vegFilterBtnActive: {
    backgroundColor: RESTAURANT_COLORS.successSoft,
    borderColor: RESTAURANT_COLORS.successBorder,
  },
  vegFilterText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  vegFilterTextActive: {
    color: RESTAURANT_COLORS.success,
  },
  categoryScroll: {
    gap: RESTAURANT_SPACING.xs,
    paddingTop: 2,
  },
  catPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  catPillActive: {
    backgroundColor: RESTAURANT_COLORS.textPrimary,
    borderColor: RESTAURANT_COLORS.textPrimary,
  },
  catPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
  },
  catPillTextActive: {
    color: RESTAURANT_COLORS.white,
  },
  scroll: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.sm,
  },
  dishCard: {
    padding: RESTAURANT_SPACING.md,
    gap: RESTAURANT_SPACING.sm,
  },
  dishTop: {
    flexDirection: 'row',
    gap: RESTAURANT_SPACING.sm,
  },
  dishImg: {
    width: 88,
    height: 88,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  dishImgPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  dishNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dishName: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  dishCategory: {
    fontSize: 11.5,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textSecondary,
    marginTop: 2,
  },
  dishDesc: {
    fontSize: 12.5,
    color: RESTAURANT_COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 3,
  },
  dishPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: RESTAURANT_COLORS.textPrimary,
    marginTop: 4,
  },
  dishFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: RESTAURANT_COLORS.border,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  editBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: RESTAURANT_RADII.sm,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
});
