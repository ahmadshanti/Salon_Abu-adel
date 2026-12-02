import type { ProductCard } from './queries';

/*
  How the shelf (المنتجات) orders and narrows the catalog's cards: ported from the website's src/lib/shelf-filters.ts.
  الرئيسية's «الكل» buttons open المنتجات with the same filter the row used (offers and «العروض أولاً», «الأحدث»,
  a category, a campaign), so the shelf starts with the same products in the same order.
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

/**
 * The cards in the chosen order; «الافتراضي» keeps the catalog's. «العروض أولاً» and «الأحدث» put the ones out of
 * stock last, each part in its order.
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
