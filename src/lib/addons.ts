import type { Addon, AddonGroup, CartAddon } from './types';

// BE lama atau null berarti ketersediaan tidak diketahui, dianggap ada.
export const isSoldOut = (addon: Addon) => addon.is_available === false;

const chosenIn = (group: AddonGroup, selected: number[]) =>
  group.addons.filter((addon) => selected.includes(addon.id) && !isSoldOut(addon));

export const isGroupFull = (group: AddonGroup, selected: number[]) => chosenIn(group, selected).length >= group.max_select;

export function toggleAddon(group: AddonGroup, current: number[], addonId: number): number[] {
  const isSingle = group.max_select === 1;
  // Buang yang habis, supaya tidak ikut terpilih lagi (dan melebihi batas) saat stoknya kembali.
  const soldOutIds = group.addons.filter(isSoldOut).map((addon) => addon.id);
  const selected = current.filter((id) => !soldOutIds.includes(id));
  if (selected.includes(addonId)) {
    return isSingle && group.min_select > 0 ? selected : selected.filter((id) => id !== addonId);
  }
  if (isSingle) {
    const groupIds = group.addons.map((addon) => addon.id);
    return [...selected.filter((id) => !groupIds.includes(id)), addonId];
  }
  return isGroupFull(group, selected) ? selected : [...selected, addonId];
}

export function isSelectionComplete(groups: AddonGroup[], selected: number[]): boolean {
  return groups.every((group) => chosenIn(group, selected).length >= group.min_select);
}

/** Pilihan yang masih tersedia. Yang habis setelah dipilih ikut gugur. */
export function pickAddons(groups: AddonGroup[], selected: number[]): CartAddon[] {
  return groups.flatMap((group) => chosenIn(group, selected).map(({ id, name, price }) => ({ id, name, price })));
}

export const addonsPrice = (addons: CartAddon[]) => addons.reduce((sum, addon) => sum + addon.price, 0);
