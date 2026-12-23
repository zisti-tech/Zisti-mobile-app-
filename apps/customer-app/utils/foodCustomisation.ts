import type {
  MenuCustomisationGroup,
  MenuCustomisationOption,
  SelectedCustomisation,
} from '@zisti/shared';

export type SelectionsByGroup = Record<string, string[]>;

export interface CustomisationValidationError {
  groupId: string;
  groupTitle: string;
  message: string;
}

export function isOptionAvailable(option: Pick<MenuCustomisationOption, 'isAvailable'>): boolean {
  return option.isAvailable !== false;
}

export function getEffectiveMinSelections(group: MenuCustomisationGroup): number {
  const explicitMin = typeof group.minSelections === 'number' ? Math.max(0, group.minSelections) : 0;
  return group.required ? Math.max(1, explicitMin) : explicitMin;
}

export function getEffectiveMaxSelections(group: MenuCustomisationGroup): number | null {
  if (group.selectionType === 'SINGLE') return 1;
  if (typeof group.maxSelections === 'number' && group.maxSelections > 0) {
    return group.maxSelections;
  }
  return null;
}

export function initializeSelections(
  groups: MenuCustomisationGroup[] = []
): SelectionsByGroup {
  const initial: SelectionsByGroup = {};
  for (const group of groups) {
    const max = getEffectiveMaxSelections(group);
    const defaults = group.options
      .filter((opt) => opt.isDefault && isOptionAvailable(opt))
      .map((opt) => opt.id);
    initial[group.id] = max !== null ? defaults.slice(0, max) : defaults;
  }
  return initial;
}

export function toggleOptionSelection(
  group: MenuCustomisationGroup,
  currentSelectedIds: string[],
  optionId: string
): { nextIds: string[]; limitWarning: string | null } {
  const option = group.options.find((o) => o.id === optionId);
  if (!option || !isOptionAvailable(option)) {
    return {
      nextIds: currentSelectedIds,
      limitWarning: 'This option is currently unavailable.',
    };
  }

  const alreadySelected = currentSelectedIds.includes(optionId);

  if (group.selectionType === 'SINGLE') {
    if (alreadySelected) {
      if (getEffectiveMinSelections(group) >= 1) {
        return { nextIds: currentSelectedIds, limitWarning: null };
      }
      return { nextIds: [], limitWarning: null };
    }
    return { nextIds: [optionId], limitWarning: null };
  }

  if (alreadySelected) {
    return {
      nextIds: currentSelectedIds.filter((id) => id !== optionId),
      limitWarning: null,
    };
  }

  const max = getEffectiveMaxSelections(group);
  if (max !== null && currentSelectedIds.length >= max) {
    return {
      nextIds: currentSelectedIds,
      limitWarning: `You can select up to ${max} option${max === 1 ? '' : 's'} for ${group.title}.`,
    };
  }

  return {
    nextIds: [...currentSelectedIds, optionId],
    limitWarning: null,
  };
}

export function validateCustomisationSelections(
  groups: MenuCustomisationGroup[] = [],
  selectionsByGroup: SelectionsByGroup
): CustomisationValidationError[] {
  const errors: CustomisationValidationError[] = [];

  for (const group of groups) {
    const selected = (selectionsByGroup[group.id] || []).filter((id) =>
      group.options.some((opt) => opt.id === id && isOptionAvailable(opt))
    );
    const min = getEffectiveMinSelections(group);
    const max = getEffectiveMaxSelections(group);

    if (selected.length < min) {
      errors.push({
        groupId: group.id,
        groupTitle: group.title,
        message:
          min === 1
            ? `Please choose an option for ${group.title}.`
            : `Please select at least ${min} options for ${group.title}.`,
      });
    } else if (max !== null && selected.length > max) {
      errors.push({
        groupId: group.id,
        groupTitle: group.title,
        message: `Select at most ${max} option${max === 1 ? '' : 's'} for ${group.title}.`,
      });
    }
  }

  return errors;
}

export function flattenSelectedCustomisations(
  groups: MenuCustomisationGroup[] = [],
  selectionsByGroup: SelectionsByGroup
): SelectedCustomisation[] {
  const result: SelectedCustomisation[] = [];
  for (const group of groups) {
    const selectedIds = selectionsByGroup[group.id] || [];
    for (const option of group.options) {
      if (selectedIds.includes(option.id) && isOptionAvailable(option)) {
        result.push({
          groupId: group.id,
          groupTitle: group.title,
          optionId: option.id,
          optionName: option.name,
          additionalPrice: Math.max(0, Number(option.additionalPrice) || 0),
        });
      }
    }
  }
  return result;
}

export function calculateCustomizedUnitPrice(
  basePrice: number,
  selectedCustomisations: SelectedCustomisation[] = []
): number {
  const extra = selectedCustomisations.reduce(
    (sum, item) => sum + Math.max(0, Number(item.additionalPrice) || 0),
    0
  );
  return Math.max(0, basePrice) + extra;
}

export function calculateCustomizedLineTotal(
  basePrice: number,
  selectedCustomisations: SelectedCustomisation[] = [],
  quantity: number = 1
): number {
  const safeQty = Math.max(1, Math.floor(quantity));
  return calculateCustomizedUnitPrice(basePrice, selectedCustomisations) * safeQty;
}
