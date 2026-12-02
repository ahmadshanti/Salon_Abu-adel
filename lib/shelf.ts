import { NEW_MIN } from './home-rails';
import type { Category, ProductCard } from './queries';
import { buildSearchIndex, cleanQuery, searchIndex, type SearchIndex } from './search';

/*
  How the shelf (المنتجات) orders and narrows the catalog's cards: ported from the website's src/lib/shelf-filters.ts
  (the same sorts, price bands, stock and offers rules, the same search), with the app's one addition, «وصل حديثاً»
  as a chip beside «خصومات». الرئيسية's «الكل» buttons open المنتجات with the same filter the row used, so the shelf
  starts with the same products in the same order.
*/

export const SORTS = ['default', 'price-asc', 'price-desc', 'sale', 'new'] as const;
export type SortKey = (typeof SORTS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  default: 'الافتراضي',
  'price-asc': 'السعر من الأقل',
  'price-desc': 'السعر من الأعلى',
  sale: 'العروض أولاً',
  new: 'الأحدث',
};

export const isSort = (v: unknown): v is SortKey => typeof v === 'string' && (SORTS as readonly string[]).includes(v);

export const PRICE_BANDS = ['lt50', '50-100', '100-200', 'gt200'] as const;
export type PriceBand = (typeof PRICE_BANDS)[number];

export const PRICE_LABELS: Record<PriceBand, string> = {
  lt50: 'أقل من ₪ 50',
  // In words, not «50–100»: a dash between two numbers turns around in a right-to-left line.
  '50-100': '₪ 50 إلى ₪ 100',
  '100-200': '₪ 100 إلى ₪ 200',
  gt200: 'فوق ₪ 200',
};

export const isPriceBand = (v: unknown): v is PriceBand => typeof v === 'string' && (PRICE_BANDS as readonly string[]).includes(v);

/** A card's band by its shown price (the lowest variant's): each price is in exactly one band. */
export function priceBand(price: number): PriceBand {
  if (price < 50) return 'lt50';
  if (price <= 100) return '50-100';
  if (price <= 200) return '100-200';
  return 'gt200';
}

export type ShelfFilters = {
  /** The search (the website's ?q=), from the search screen's «كل النتائج». */
  q: string;
  /** Discounted only («خصومات»). */
  offers: boolean;
  /** «وصل حديثاً»: the products added in the last 30 days (or the latest, as الرئيسية's row), newest first. */
  fresh: boolean;
  /** In stock only. */
  stock: boolean;
  price: PriceBand | null;
  sort: SortKey;
  /** A campaign's own shelf (its row's «الكل» on الرئيسية). */
  campaign: string | null;
};

export const NO_FILTERS: ShelfFilters = { q: '', offers: false, fresh: false, stock: false, price: null, sort: 'default', campaign: null };

/** How many filters the sheet holds (the badge on its button): stock, price and the order. */
export const sheetFilterCount = (f: ShelfFilters) => Number(f.stock) + Number(f.price !== null) + Number(f.sort !== 'default');

/**
 * The cards in the chosen order; «الافتراضي» keeps the order given (the catalog's, or the search's ranking).
 * «العروض أولاً» and «الأحدث» put the ones out of stock last, each part in its order.
 */
export function sortProducts(list: ProductCard[], sort: SortKey): ProductCard[] {
  if (sort === 'default') return list;
  const ranked = list.map((p, i) => ({ p, i }));
  const outLast = sort === 'sale' || sort === 'new';
  const out = (x: ProductCard) => (outLast && x.stock_state === 'out' ? 1 : 0);
  const key =
    sort === 'price-asc'
      ? (x: ProductCard) => x.price_ils
      : sort === 'price-desc'
        ? (x: ProductCard) => -x.price_ils
        : sort === 'sale'
          ? (x: ProductCard) => -(x.discount_pct ?? 0)
          : (x: ProductCard) => -Date.parse(x.created_at);
  return ranked.sort((a, b) => out(a.p) - out(b.p) || key(a.p) - key(b.p) || a.i - b.i).map((x) => x.p);
}

/** The catalog's search index: name, family, category and slug, as the website's header search. */
export function shelfSearchIndex(products: ProductCard[], categories: Category[]): SearchIndex<ProductCard> {
  const nameById = new Map(categories.map((c) => [c.id, c.name_ar]));
  return buildSearchIndex(products, (p) => [p.name_ar, p.family_ar, nameById.get(p.category_id) ?? null, p.slug]);
}

/**
 * The shelf: the category, the search, the chips and the sheet's filters, in the chosen order. «وصل حديثاً» follows
 * الرئيسية's row: the products of the last 30 days, or every product when fewer than NEW_MIN are that new; newest
 * first unless another order is chosen. A search keeps its ranking under «الافتراضي».
 */
export function shelf(
  products: ProductCard[],
  index: SearchIndex<ProductCard> | null,
  f: ShelfFilters,
  categoryId: string | null,
): ProductCard[] {
  const q = cleanQuery(f.q);
  let list = q && index ? searchIndex(index, q) : products;
  const freshOnly = f.fresh && products.filter((p) => p.is_new && p.stock_state !== 'out').length >= NEW_MIN;
  list = list.filter(
    (p) =>
      (!categoryId || p.category_id === categoryId) &&
      (!f.offers || p.discount_pct != null) &&
      (!freshOnly || p.is_new) &&
      (!f.stock || p.stock_state !== 'out') &&
      (!f.price || priceBand(p.price_ils) === f.price) &&
      (!f.campaign || p.campaign?.slug === f.campaign),
  );
  const sort = f.sort !== 'default' ? f.sort : f.campaign || f.offers ? 'sale' : f.fresh ? 'new' : 'default';
  return sortProducts(list, sort);
}
