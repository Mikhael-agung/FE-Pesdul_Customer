import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useCart } from "../cart/CartContext";
import { usePublicSettings } from "../hooks/usePublicSettings";
import { useStore } from "../hooks/useStore";
import { tableLabel } from "../lib/format";
import { useBrand } from "../hooks/useBrand";
import { BrandInitial, BrandLogo } from "./BrandLogo";

const items = [
  { to: "/", icon: "restaurant_menu", label: "Menu", end: true },
  { to: "/orders", icon: "receipt_long", label: "Pesanan", end: false },
  { to: "/cart", icon: "shopping_cart", label: "Keranjang", end: false },
];

function CartBadge() {
  const { count } = useCart();
  if (!count) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
      {count}
    </span>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { visit, changeBranch } = useStore();
  const { tableInput, closedMessage } = usePublicSettings();
  // Di mode manual nomor dari QR meja tidak dipakai, jadi jangan ditampilkan seolah-olah berlaku.
  const isTableShown = visit.table?.order_type === "takeaway" || tableInput === "auto";
  const { user } = useAuth();
  const { company, isLoading } = useBrand();
  const [isWordmark, setIsWordmark] = useState(false);
  const brandName = company?.name ?? "PESDUL'S";
  return (
    <div className="min-h-dvh pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 bg-surface/90 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/" aria-label={isLoading ? "Menu" : brandName} className={`flex shrink-0 items-center gap-2 ${isLoading ? "invisible" : ""}`}>
            {company ? (
              <BrandLogo company={company} onSettled={setIsWordmark} squareClassName="h-9 w-9 rounded-lg" wideClassName="h-8 max-w-24 sm:max-w-36" fallback={<BrandInitial name={company.name} className="h-9 w-9 rounded-lg text-lg" />} />
            ) : (
              <img src="/logo-icon.svg" alt="" className="h-8 w-8" />
            )}
            {!isWordmark && (
              <span className="hidden max-w-48 truncate font-headline text-base font-extrabold tracking-tight text-primary sm:inline">
                {brandName}
              </span>
            )}
          </Link>
          <div className="flex min-w-0 flex-1 flex-col leading-tight md:flex-none">
            <span className="text-[11px] text-on-surface-variant">
              Lokasi Resto
            </span>
            {visit.hasOtherBranches ? (
              <button onClick={changeBranch} aria-label={`Ganti cabang, sekarang ${visit.branch.name}`} className="-my-1 flex min-w-0 items-center gap-0.5 py-1 text-left">
                <span className="truncate font-headline text-sm font-bold">{visit.branch.name}</span>
                <span className="icon text-primary">expand_more</span>
              </button>
            ) : (
              <span className="flex items-center gap-1.5">
                <span className="truncate font-headline text-sm font-bold">{visit.branch.name}</span>
                {visit.table && isTableShown && (
                  <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-on-primary">
                    {tableLabel(visit.table)}
                  </span>
                )}
              </span>
            )}
          </div>
          <nav className="hidden items-center gap-1 lg:flex">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ${isActive
                    ? "bg-secondary-fixed text-primary"
                    : "text-on-surface-variant hover:bg-surface-container-high"
                  }`
                }
              >
                <span className="icon">{item.icon}</span>
                {item.label}
                {item.to === "/cart" && <CartBadge />}
              </NavLink>
            ))}
          </nav>
          <Link to="/me" aria-label="Akun" className="-mr-2 flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-on-surface-variant hover:bg-surface-container-high">
            <span className="hidden max-w-32 truncate text-sm sm:block">{user?.name}</span>
            <span className="icon" style={{ fontSize: 24 }}>account_circle</span>
          </Link>
        </div>
      </header>

      <main className="animate-fade-in mx-auto w-full max-w-5xl px-4 py-4">
        {/* Di halaman pesanan yang sudah masuk tidak ditampilkan: pesanan itu tetap diproses dan bisa dibayar. */}
        {closedMessage && !pathname.startsWith("/orders") && (
          <p role="status" data-testid="closed-banner" className="mb-3 flex items-center gap-2 rounded-2xl bg-error-container p-3 text-sm font-semibold text-on-error-container">
            <span className="icon" style={{ fontSize: 20 }}>schedule</span>
            {closedMessage}
          </p>
        )}
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex rounded-t-[20px] bg-surface-container-lowest/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_color-mix(in_srgb,var(--color-primary)_6%,transparent)] backdrop-blur-xl md:inset-x-auto md:bottom-4 md:left-1/2 md:w-[420px] md:-translate-x-1/2 md:rounded-full md:pb-0 md:shadow-[0_8px_24px_color-mix(in_srgb,var(--color-primary)_18%,transparent)] lg:hidden">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
  `flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
    isActive ? 'font-bold text-primary' : 'font-semibold text-on-surface-variant'
  }`
}
          >
            <span className="relative">
              <span className="icon" style={{ fontSize: 24 }}>
                {item.icon}
              </span>
              {item.to === "/cart" && <CartBadge />}
            </span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
