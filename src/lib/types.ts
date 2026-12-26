export type OrderType = 'dine_in' | 'takeaway';
export type OrderStatus = 'pending_payment' | 'paid' | 'cooking' | 'done' | 'picked_up' | 'refunded' | 'expired' | 'cancelled';

export type Category = { id: number; name: string };

export type Addon = { id: number; name: string; price: number; is_available: boolean | null };

export type AddonGroup = {
    id: number;
    name: string;
    min_select: number;
    max_select: number;
    addons: Addon[];
};

export type CartAddon = Pick<Addon, 'id' | 'name' | 'price'>;

export type Menu = {
    id: number;
    name: string;
    price: number;
    image_url: string;
    category: Category | null;
    description: string | null;
    has_spice_level: boolean;
    spice_levels: number[];
    stock_remaining: number;
    is_available: boolean;
    addon_groups?: AddonGroup[];
};

/** Hanya info: tidak mengubah harga. */
export type Promo = { id: number; title: string; image_url: string; menu_id: number | null };

export type CartItemInput = {
    menu_id: number;
    qty: number;
    spice_level?: number | null;
    note?: string | null;
    addon_ids?: number[];
};

export type OrderItem = {
    menu_id: number;
    name: string;
    qty: number;
    unit_price: number;
    spice_level: number | null;
    note: string | null;
    addons?: { group_name: string; name: string; price: number }[];
    subtotal?: number;
};

export type Payment = {
    status: 'pending' | 'paid' | 'failed' | 'expired';
    gross_amount: number;
    qr_string: string;
    qr_url: string | null;
    expires_at: string;
};

export type PaymentMethod ='qris' | 'cashier' | 'va';

export type PaymentMethodInfo = {id: PaymentMethod; label: string; enabled: boolean};

export type PublicSettings = {
    dine_in_full: boolean;
    /** null: cabang belum punya meja, jadi nomornya tidak ditanyakan. */
    table_input: 'manual' | 'auto' | null;
    payment_methods: PaymentMethodInfo[];
    /** open=false: cabang di luar jam buka (`hours`) atau ditutup staf (`manual`). */
    ordering?: { open: boolean; reason: 'hours' | 'manual' | null; reopens: string | null };
};

export type Order = {
    code: string;
    order_type: OrderType;
    table_number?: string | null;
    payment_method: PaymentMethod | null;
    status: OrderStatus;
    status_label: string;
    total: number;
    /** Uang yang sudah dikembalikan, bisa baru sebagian. */
    refunded_total?: number;
    items: OrderItem[];
    qr_token: string | null;
    estimate_minutes: number | null;
    can_change_type: boolean;
    type_logs: { old_type: OrderType; new_type: OrderType; changed_at: string }[];
    payment: Payment | null;
    created_at: string;
    expires_at: string;
};

export type OrderSummary = Pick<
    Order,
    'code' | 'status' | 'status_label' | 'order_type' | 'total' | 'created_at'
> & {payment_method?: PaymentMethod | null};

export type PageMeta = { current_page: number; per_page: number; total: number; last_page: number };

export type WaitlistEntry = {
    id: string;
    number: number;
    party_size: number;
    status: 'waiting' | 'called' | 'seated' | 'no_show' | 'cancelled';
    table_number: string | null;
    call_expires_at: string | null;
    /** Urutan mulai dari 1. null kalau sudah tidak menunggu. */
    position: number | null;
};
