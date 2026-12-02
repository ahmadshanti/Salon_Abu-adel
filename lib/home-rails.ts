import type { ProductCard } from './queries';

/*
  الرئيسية's rows of cards, «خصومات», «وصل حديثاً» and a campaign's, picked from the catalog: ported unchanged from the
  website (src/lib/home-rails.ts). Never a product out of stock (the owner's rule, 2026-11-10); their «الكل» shelves
  keep those, at the end (lib/shelf.ts sortProducts).
*/

/** At most this many cards in a row (the rest are on the shelf behind «الكل»). */
export const RAIL_MAX = 12;
/** «وصل حديثاً» falls back to the latest products when fewer than this were added in the last 30 days. */
export const NEW_MIN = 6;

export type Rail = {
  /** The cards shown (at most RAIL_MAX). */
  items: ProductCard[];
  /** The count beside the title: every in-stock product the row stands for. */
  total: number;
};

const newestFirst = (a: ProductCard, b: ProductCard) => Date.parse(b.created_at) - Date.parse(a.created_at);
const inStock = (p: ProductCard) => p.stock_state !== 'out';

/** «خصومات»: every in-stock product with a discount, the biggest first; ties keep the catalog's order. */
export function offersRail(products: ProductCard[]): Rail {
  const offers = products
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.discount_pct != null && inStock(p))
    .sort((a, b) => (b.p.discount_pct ?? 0) - (a.p.discount_pct ?? 0) || a.i - b.i)
    .map(({ p }) => p);
  return { items: offers.slice(0, RAIL_MAX), total: offers.length };
}

/**
 * «وصل حديثاً»: the in-stock products added in the last 30 days, newest first; when fewer than NEW_MIN, the latest
 * RAIL_MAX in-stock products whatever their age (the row is never thin).
 */
export function newRail(products: ProductCard[]): Rail {
  const available = products.filter(inStock);
  const recent = available.filter((p) => p.is_new).sort(newestFirst);
  if (recent.length >= NEW_MIN) return { items: recent.slice(0, RAIL_MAX), total: recent.length };
  const latest = [...available].sort(newestFirst).slice(0, RAIL_MAX);
  return { items: latest, total: latest.length };
}

/** A campaign's row: its in-stock products, the biggest campaign discount first; ties keep the catalog's order. */
export function campaignRail(products: ProductCard[], slug: string): Rail {
  const items = products
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.campaign?.slug === slug && inStock(p))
    .sort((a, b) => (b.p.campaign?.discount_pct ?? 0) - (a.p.campaign?.discount_pct ?? 0) || a.i - b.i)
    .map(({ p }) => p);
  return { items: items.slice(0, RAIL_MAX), total: items.length };
}
