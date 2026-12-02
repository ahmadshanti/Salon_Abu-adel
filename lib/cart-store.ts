import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/*
  The cart, ported from the website's src/lib/cart-store.ts: a tiny external store read with useSyncExternalStore,
  one line per variant (v2). The website keeps it in localStorage; here it is AsyncStorage, under the same key and
  shape. Prices here are for display only: place_order() recomputes them from the database.
*/

export type CartLine = {
  /** Variant id: what place_order() receives. */
  id: string;
  /** Product slug and variant sku, for the way back to the product page. */
  slug: string;
  sku: string;
  name_ar: string;
  /** «أسود، مقاس L»; null for a product without options. */
  variant_name_ar: string | null;
  volume_ml: number | null;
  price_ils: number;
  /** The price before the discount, for display. */
  compare_at_ils?: number | null;
  image_path: string | null;
  qty: number;
};

export const MAX_QTY = 20;
export const MAX_LINES = 30;
const KEY = 'adli-cart';
const EMPTY: CartLine[] = [];

let lines: CartLine[] = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function isLine(x: unknown): x is CartLine {
  if (!x || typeof x !== 'object') return false;
  const l = x as Record<string, unknown>;
  return (
    typeof l.id === 'string' &&
    typeof l.slug === 'string' &&
    typeof l.sku === 'string' &&
    typeof l.name_ar === 'string' &&
    (l.variant_name_ar === null || typeof l.variant_name_ar === 'string') &&
    typeof l.price_ils === 'number' &&
    (l.compare_at_ils == null || typeof l.compare_at_ils === 'number') &&
    typeof l.qty === 'number' &&
    Number.isInteger(l.qty) &&
    l.qty >= 1 &&
    l.qty <= MAX_QTY
  );
}

function parse(raw: string | null): CartLine[] {
  try {
    const data = JSON.parse(raw ?? 'null');
    if (data?.v === 2 && Array.isArray(data.lines)) return data.lines.filter(isLine).slice(0, MAX_LINES);
  } catch {
    // Corrupt: start empty.
  }
  return EMPTY;
}

/** Reads the saved cart once, at the first subscriber. A change made before it arrives wins over it. */
function ensureLoaded() {
  if (loading) return;
  let changed = false;
  const unsub = (() => {
    const mark = () => (changed = true);
    listeners.add(mark);
    return () => listeners.delete(mark);
  })();
  loading = AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!changed) {
        lines = parse(raw);
        notify();
      }
    })
    .catch(() => {})
    .finally(unsub);
}

function write(next: CartLine[]) {
  lines = next;
  AsyncStorage.setItem(KEY, JSON.stringify({ v: 2, lines })).catch(() => {
    // Storage failed: the cart lasts until the app closes.
  });
  notify();
}

/** A line whose price is different now: what the cart said, and what it is. */
export type PriceChange = { id: string; name: string; from: number; to: number };

/**
 * The lines whose unit price differs from `prices` (the database's, now), in the cart's order. Lines the database
 * didn't answer for are left as they are (place_order decides those).
 */
export function priceChanges(current: CartLine[], prices: { id: string; price_ils: number }[]): PriceChange[] {
  const now = new Map(prices.map((p) => [p.id, p.price_ils]));
  return current.flatMap((l) => {
    const to = now.get(l.id);
    return to !== undefined && to !== l.price_ils
      ? [{ id: l.id, name: l.variant_name_ar ? `${l.name_ar} ${l.variant_name_ar}` : l.name_ar, from: l.price_ils, to }]
      : [];
  });
}

export const cartStore = {
  subscribe(listener: () => void) {
    ensureLoaded();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): CartLine[] {
    ensureLoaded();
    return lines;
  },
  add(product: Omit<CartLine, 'qty'>, qty = 1) {
    const existing = lines.find((l) => l.id === product.id);
    if (existing) {
      write(lines.map((l) => (l.id === product.id ? { ...l, ...product, qty: Math.min(MAX_QTY, l.qty + qty) } : l)));
    } else if (lines.length < MAX_LINES) {
      write([...lines, { ...product, qty: Math.min(MAX_QTY, qty) }]);
    }
  },
  setQty(id: string, qty: number) {
    if (qty <= 0) write(lines.filter((l) => l.id !== id));
    else write(lines.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)));
  },
  remove(id: string) {
    write(lines.filter((l) => l.id !== id));
  },
  clear() {
    write(EMPTY);
  },
  /** The prices now (the order sheet's check before WhatsApp): each line answered for takes its price and struck one. */
  reprice(prices: { id: string; price_ils: number; compare_at_ils: number | null }[]) {
    const now = new Map(prices.map((p) => [p.id, p]));
    write(
      lines.map((l) => {
        const p = now.get(l.id);
        return p ? { ...l, price_ils: p.price_ils, compare_at_ils: p.compare_at_ils } : l;
      }),
    );
  },
};

/** The website's useCart(): the lines, the count (pieces), the total, and the store's actions. */
export function useCart() {
  const current = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
  const count = current.reduce((n, l) => n + l.qty, 0);
  const total = current.reduce((n, l) => n + l.qty * l.price_ils, 0);
  return { lines: current, count, total, ...cartStore };
}
