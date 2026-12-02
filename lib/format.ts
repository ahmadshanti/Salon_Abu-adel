import { SITE_URL, SUPABASE_URL } from './config';

/* Ported from the website's src/lib/format.ts: prices, discounts and product photo URLs. */

/** Price as the brand book sets it: shekel sign first, western digits. */
export const formatPrice = (ils: number) => `₪ ${ils}`;

/** ‎-25%: a discount from the price before it, rounded, at least 1. */
export const discountPct = (price: number, compareAt: number) =>
  Math.max(1, Math.round(((compareAt - price) / compareAt) * 100));

/**
 * Local paths ("/products/x.svg") are the website's public/ files; anything else lives in the `products` Storage
 * bucket. A Storage photo's two files: <uuid>.webp (1600px) and <uuid>.sm.webp beside it (the 4:5 card at 2×).
 * Only the large one is recorded in products.image_path. Null for no photo or a file in public/ (demo SVGs).
 */
export function productImagePaths(path: string | null): { large: string; small: string } | null {
  if (!path || path.startsWith('/')) return null;
  return { large: path, small: path.replace(/\.webp$/, '.sm.webp') };
}

/**
 * "sm" for lists, "lg" for a large photo. The website serves a local path from its own origin; the app has no
 * origin, so a local path gives null (no photo) instead of a broken URL.
 */
export function productImageSrc(path: string | null, size: 'sm' | 'lg' = 'lg'): string | null {
  if (!path) return null;
  const files = productImagePaths(path);
  if (!files) return null;
  const file = size === 'sm' && path.endsWith('.webp') ? files.small : files.large;
  return `${SUPABASE_URL}/storage/v1/object/public/products/${file}`;
}

/** «منتج واحد»، «منتجان»، «3 منتجات»، «11 منتجاً». */
export function productCount(n: number) {
  if (n === 1) return 'منتج واحد';
  if (n === 2) return 'منتجان';
  if (n <= 10) return `${n} منتجات`;
  return `${n} منتجاً`;
}

/** Card / product meta line: family (or the category name), then volume. */
export function metaLine(family: string | null, categoryName: string | undefined, volumeMl: number | null) {
  return [family ?? categoryName, volumeMl ? `${volumeMl} مل` : null].filter(Boolean).join('، ');
}

/** The card's corner ribbon: «‎-X%» (the discount wins; «حتى» when the prices vary) or «جديد». */
export function ribbonOf(
  view: { discount_pct: number | null; price_varies: boolean; compare_at_ils: number | null },
  isNew: boolean | undefined,
): { kind: 'off' | 'new'; text: string } | null {
  if (view.discount_pct) return { kind: 'off', text: `${view.price_varies && !view.compare_at_ils ? 'حتى ' : ''}‎-${view.discount_pct}%` };
  if (isNew) return { kind: 'new', text: 'جديد' };
  return null;
}

/** The product's page on the website («اطلب»: ordering stays there for now); `sku` opens it on that variant. */
export const productPageUrl = (slug: string, sku?: string | null) =>
  `${SITE_URL}/p/${encodeURIComponent(slug)}${sku ? `?v=${encodeURIComponent(sku)}` : ''}`;
