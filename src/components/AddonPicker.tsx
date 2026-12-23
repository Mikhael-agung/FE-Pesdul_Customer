import { isGroupFull, isSoldOut, toggleAddon } from '../lib/addons';
import { rupiah } from '../lib/format';
import type { AddonGroup } from '../lib/types';

function selectionHint({ min_select: min, max_select: max }: AddonGroup) {
  if (max === 1 || min === max) return `Pilih ${max}`;
  return min > 0 ? `Pilih ${min}–${max}` : `Maks. ${max}`;
}

export function AddonPicker({
  groups,
  selected,
  onChange,
}: {
  groups: AddonGroup[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  return groups.map((group) => {
    const isRequired = group.min_select > 0;
    const isSingle = group.max_select === 1;
    const isFull = isGroupFull(group, selected);
    const role = isSingle && isRequired ? 'radio' : 'checkbox';
    return (
      <section key={group.id} className="flex flex-col gap-2 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <h3 className="font-headline text-base font-bold">{group.name}</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                isRequired ? 'bg-primary-fixed text-on-primary-fixed-variant' : 'bg-surface-container-high text-on-surface-variant'
              }`}
            >
              {isRequired ? 'Wajib' : 'Opsional'}
            </span>
          </div>
          <span className="text-xs text-on-surface-variant">{selectionHint(group)}</span>
        </div>
        <div role={role === 'radio' ? 'radiogroup' : 'group'} aria-label={group.name} className="flex flex-col gap-2">
          {group.addons.map((addon) => {
            const soldOut = isSoldOut(addon);
            const isChecked = !soldOut && selected.includes(addon.id);
            const icon = isSingle
              ? isChecked ? 'radio_button_checked' : 'radio_button_unchecked'
              : isChecked ? 'check_box' : 'check_box_outline_blank';
            return (
              <button
                key={addon.id}
                type="button"
                role={role}
                aria-checked={isChecked}
                disabled={soldOut || (!isSingle && !isChecked && isFull)}
                onClick={() => onChange(toggleAddon(group, selected, addon.id))}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm disabled:opacity-50 ${
                  isChecked ? 'bg-secondary-fixed ring-2 ring-primary' : 'bg-surface-container-low'
                }`}
              >
                <span aria-hidden className="icon text-primary" style={{ fontSize: 20 }}>{icon}</span>
                <span className="min-w-0 flex-1 font-semibold">{addon.name}</span>
                <span className="shrink-0 text-xs">
                  {soldOut ? 'Habis' : addon.price > 0 ? `+${rupiah(addon.price)}` : 'Gratis'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );
  });
}
