import type { ImageSourcePropType } from 'react-native';
import type { MenuItem } from '@zisti/shared';

const LOCAL_DISH_IMAGE_OVERRIDES: Record<string, ImageSourcePropType> = {
  'item-103': require('../assets/categories/breads.webp'),
  'item-106': require('../assets/categories/breads.webp'),
  'item-202': require('../assets/categories/starters.webp'),
  'item-401': require('../assets/categories/south-indian.webp'),
};

export function resolveDishImageSource(item: Pick<MenuItem, 'id' | 'imageUrl'>): {
  source: ImageSourcePropType;
  isLocalAsset: boolean;
} {
  const localAsset = LOCAL_DISH_IMAGE_OVERRIDES[item.id];
  if (localAsset) {
    return { source: localAsset, isLocalAsset: true };
  }
  return { source: { uri: item.imageUrl }, isLocalAsset: false };
}
