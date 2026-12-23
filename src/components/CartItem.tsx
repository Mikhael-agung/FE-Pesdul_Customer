import { lineTotal, type CartLine } from '../cart/CartContext';
import { rupiah } from '../lib/format';

export type LineCheck = {
  menu_id: number;
  unit_price: number;
  qty: number;
  available: boolean;
  stock_remaining: number;
  subtotal: number;
  unavailable_addon_ids?: number[];
};

/** Stok dihitung lintas baris untuk menu yang sama, seperti di BE. */
function problemsOf(line: CartLine, check: LineCheck, menuQty: number): string[] {
  const unavailableIds = check.unavailable_addon_ids ?? [];
  const problems = line.addons
    .filter((addon) => unavailableIds.includes(addon.id))
    .map((addon) => `${addon.name} sedang habis. Hapus item ini lalu pilih ulang.`);
  if (check.stock_remaining <= 0) problems.push('Menu ini sudah habis. Hapus dari keranjang.');
  else if (menuQty > check.stock_remaining) problems.push(`Stok tersisa ${check.stock_remaining}. Kurangi jumlah.`);
  else if (!check.available && problems.length === 0) problems.push('Menu ini sedang tidak tersedia.');
  return problems;
}

export function CartItem({
  line,
  check,
  menuQty,
  errors = [],
  onQty,
  onNote,
}: {
  line: CartLine;
  check?: LineCheck;
  menuQty: number;
  errors?: string[];
  onQty: (q: number) => void;
  onNote: (n: string) => void;
}) {
  const problems = [...errors, ...(check ? problemsOf(line, check, menuQty) : [])];
  const priceChanged = check && check.subtotal !== lineTotal(line);
  return (
    <li data-testid="cart-item" className="rounded-2xl bg-surface-container-lowest p-3 shadow-sm">
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-container-low">
          {line.image_url && <img src={line.image_url} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-headline text-sm font-bold">{line.name}</h3>
          {line.spice_level !== null && <p className="text-xs text-on-surface-variant">Pedas level {line.spice_level}</p>}
          {line.addons.length > 0 && <p className="text-xs text-on-surface-variant">{line.addons.map((addon) => addon.name).join(', ')}</p>}
          <p className="mt-1 font-headline text-sm font-bold">{rupiah(lineTotal(line) / line.qty)}</p>
        </div>
        <div className="flex items-center gap-1 self-start">
          <button aria-label="Kurangi" onClick={() => onQty(line.qty - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high">
            <span className="icon">{line.qty === 1 ? 'delete' : 'remove'}</span>
          </button>
          <span className="w-7 text-center text-sm font-bold" data-testid="qty">{line.qty}</span>
          <button aria-label="Tambah" onClick={() => onQty(line.qty + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary">
            <span className="icon">add</span>
          </button>
        </div>
      </div>
      <input
        value={line.note}
        maxLength={200}
        onChange={(e) => onNote(e.target.value)}
        placeholder="Catatan (opsional), mis. tanpa bawang"
        className="mt-2 h-10 w-full rounded-lg bg-surface-container-low px-3 text-xs placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
      />
      {problems.map((problem) => (
        <p key={problem} className="mt-2 rounded-lg bg-error-container p-2 text-xs text-on-error-container">{problem}</p>
      ))}
      {priceChanged && (
        <p className="mt-2 rounded-lg bg-amber-100 p-2 text-xs text-amber-800">
          Harga berubah menjadi {rupiah(check.subtotal / check.qty)} per porsi.
        </p>
      )}
    </li>
  );
}
