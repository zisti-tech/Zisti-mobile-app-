import React, { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MenuItem } from '@zisti/shared';
import {
  RESTAURANT_COLORS,
  RESTAURANT_RADII,
  RESTAURANT_SPACING,
  RESTAURANT_TYPOGRAPHY,
  TOUCH_TARGET_MIN,
} from '../theme/tokens';
import { validateMenuItemInput } from '../utils/menuHelpers';
import { isValidDishImageUrl } from '../services/restaurantMenuService';
import { VegBadge } from './VegBadge';
import { Divider, PrimaryButton, SecondaryButton } from './ui';

export interface MenuItemEditorValues {
  name: string;
  price: number;
  category: string;
  description: string;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl?: string;
}

interface MenuItemEditorModalProps {
  visible: boolean;
  editingItem: MenuItem | null;
  categories: string[];
  onClose: () => void;
  onSave: (values: MenuItemEditorValues) => Promise<boolean | void> | boolean | void;
}

export const MenuItemEditorModal: React.FC<MenuItemEditorModalProps> = ({
  visible,
  editingItem,
  categories,
  onClose,
  onSave,
}) => {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Recommended');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isVeg, setIsVeg] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [errors, setErrors] = useState<{ name?: string; price?: string; imageUrl?: string }>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingItem) {
      setName(editingItem.name);
      setPrice(String(editingItem.price));
      setCategory(editingItem.category);
      setDescription(editingItem.description);
      setImageUrl(editingItem.imageUrl || '');
      setIsVeg(editingItem.isVeg);
      setIsAvailable(editingItem.isAvailable);
    } else {
      setName('');
      setPrice('');
      setCategory('Recommended');
      setDescription('');
      setImageUrl('');
      setIsVeg(true);
      setIsAvailable(true);
    }
    setErrors({});
    setIsSaving(false);
  }, [visible, editingItem]);

  const handleSave = async () => {
    if (isSaving) return;
    const validation = validateMenuItemInput({ name, price });
    const imgError = !isValidDishImageUrl(imageUrl)
      ? 'Image URL must start with http:// or https://.'
      : undefined;
    if (!validation.valid || !validation.parsedPrice || imgError) {
      setErrors({ ...validation.errors, ...(imgError ? { imageUrl: imgError } : {}) });
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        price: validation.parsedPrice,
        category: category.trim() || 'Recommended',
        description: description.trim(),
        isVeg,
        isAvailable,
        imageUrl: imageUrl.trim() || undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const quickCategories = categories.filter((c) => c !== 'All');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <View>
              <Text style={RESTAURANT_TYPOGRAPHY.sectionTitle}>
                {editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
              </Text>
              <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                Fields marked * are required
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close editor"
            >
              <Ionicons
                name="close"
                size={20}
                color={RESTAURANT_COLORS.textPrimary}
              />
            </TouchableOpacity>
          </View>

          <Divider />

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.formBody}
          >
            {/* Image preview */}
            {imageUrl.trim() ? (
              <Image
                source={{ uri: imageUrl.trim() }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            ) : null}

            <Text style={styles.label}>Dish Name *</Text>
            <TextInput
              style={[styles.input, errors.name && styles.inputError]}
              placeholder="e.g. Hyderabadi Chicken Biryani"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
              value={name}
              onChangeText={(val) => {
                setName(val);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
            {errors.name ? (
              <Text style={styles.errorText}>{errors.name}</Text>
            ) : null}

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={styles.label}>Price (₹) *</Text>
                <TextInput
                  style={[styles.input, errors.price && styles.inputError]}
                  placeholder="289"
                  placeholderTextColor={RESTAURANT_COLORS.textMuted}
                  keyboardType="numeric"
                  value={price}
                  onChangeText={(val) => {
                    setPrice(val);
                    if (errors.price) {
                      setErrors((prev) => ({ ...prev, price: undefined }));
                    }
                  }}
                />
                {errors.price ? (
                  <Text style={styles.errorText}>{errors.price}</Text>
                ) : null}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>Category</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Recommended"
                  placeholderTextColor={RESTAURANT_COLORS.textMuted}
                  value={category}
                  onChangeText={setCategory}
                />
              </View>
            </View>

            {quickCategories.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catRow}
              >
                {quickCategories.map((cat) => {
                  const selected = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, selected && styles.catChipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          selected && styles.catChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Ingredients, portion size, or preparation highlights"
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
              multiline
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.label}>Image URL (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://..."
              placeholderTextColor={RESTAURANT_COLORS.textMuted}
              autoCapitalize="none"
              keyboardType="url"
              value={imageUrl}
              onChangeText={setImageUrl}
            />

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Dietary Type</Text>
              <View style={styles.dietRow}>
                <TouchableOpacity
                  style={[styles.dietChip, isVeg && styles.dietChipVeg]}
                  onPress={() => setIsVeg(true)}
                >
                  <VegBadge isVeg size={13} />
                  <Text style={styles.dietText}>Veg</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.dietChip, !isVeg && styles.dietChipNonVeg]}
                  onPress={() => setIsVeg(false)}
                >
                  <VegBadge isVeg={false} size={13} />
                  <Text style={styles.dietText}>Non-Veg</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.switchRow}>
              <View>
                <Text style={styles.switchLabel}>Available for Orders</Text>
                <Text style={RESTAURANT_TYPOGRAPHY.caption}>
                  Turn off to temporarily mark out of stock
                </Text>
              </View>
              <Switch
                value={isAvailable}
                onValueChange={setIsAvailable}
                trackColor={{
                  false: RESTAURANT_COLORS.errorBorder,
                  true: RESTAURANT_COLORS.successBorder,
                }}
                thumbColor={
                  isAvailable
                    ? RESTAURANT_COLORS.success
                    : RESTAURANT_COLORS.error
                }
              />
            </View>
          </ScrollView>

          <Divider />

          <View style={styles.footer}>
            <SecondaryButton
              label="Cancel"
              onPress={onClose}
              disabled={isSaving}
              style={styles.cancelBtn}
            />
            <PrimaryButton
              label={editingItem ? 'Save Changes' : 'Add Dish'}
              onPress={handleSave}
              loading={isSaving}
              disabled={isSaving}
              style={styles.saveBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 23, 23, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: RESTAURANT_COLORS.surface,
    borderTopLeftRadius: RESTAURANT_RADII.cardLg,
    borderTopRightRadius: RESTAURANT_RADII.cardLg,
    maxHeight: '90%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: RESTAURANT_COLORS.borderStrong,
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: 14,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBody: {
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingVertical: RESTAURANT_SPACING.md,
    gap: 10,
  },
  previewImage: {
    width: '100%',
    height: 140,
    borderRadius: RESTAURANT_RADII.md,
    backgroundColor: RESTAURANT_COLORS.surfaceMuted,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textSecondary,
    marginTop: 2,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    borderRadius: RESTAURANT_RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: RESTAURANT_COLORS.textPrimary,
  },
  inputError: {
    borderColor: RESTAURANT_COLORS.error,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.error,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 4,
  },
  catRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RESTAURANT_RADII.pill,
    backgroundColor: RESTAURANT_COLORS.background,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
  },
  catChipActive: {
    backgroundColor: RESTAURANT_COLORS.accentSoft,
    borderColor: RESTAURANT_COLORS.accentBorder,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: RESTAURANT_COLORS.textSecondary,
  },
  catChipTextActive: {
    color: RESTAURANT_COLORS.accent,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  dietRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dietChip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: RESTAURANT_RADII.md,
    borderWidth: 1,
    borderColor: RESTAURANT_COLORS.border,
    backgroundColor: RESTAURANT_COLORS.background,
  },
  dietChipVeg: {
    backgroundColor: RESTAURANT_COLORS.successSoft,
    borderColor: RESTAURANT_COLORS.successBorder,
  },
  dietChipNonVeg: {
    backgroundColor: RESTAURANT_COLORS.errorSoft,
    borderColor: RESTAURANT_COLORS.errorBorder,
  },
  dietText: {
    fontSize: 13,
    fontWeight: '700',
    color: RESTAURANT_COLORS.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: RESTAURANT_SPACING.screen,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.5,
  },
});
