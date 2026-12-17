import type { SupabaseClient } from '@supabase/supabase-js';
import type { AvailabilityDay, BookingStatus, RescheduleDay } from './bookings';
import { rangeStart } from './bookings';
import { discountPct } from './format';
import { PHONE_MESSAGES, normalizeMobile, phoneProblem } from './phone';
import type { DayHours, Extensions, Week, Weekday } from './salon';
import { SUPABASE_URL } from './config';

/*
  Every read and write the app makes straight to Supabase (RLS and the database's functions decide what is allowed),
  ported from the website: src/lib/salon-data.ts, src/lib/catalog.ts, the booking page's and «حسابي»'s Server Actions.
  Creating a booking, signing in / up and deleting the account go through the website instead (lib/api.ts).

  Named columns only, never select('*'): product_variants.stock_quantity is not granted to the API roles, and
  availability is read as stock_state from the variant_availability view.

  Each function takes the client, so the same queries run from Node in a check; screens import them through
  lib/data.ts, which passes the app's client. Reads answer null when they couldn't load (the screen says so).
*/

type Db = SupabaseClient;

const logError = (where: string, error: { code?: string; message?: string }) =>
  console.warn(where, error.code, error.message);

/* ---------- Salon: hours, services, barbers (website: src/lib/salon-data.ts) ---------- */

export type SalonService = {
  id: string;
  name_ar: string;
  price_ils: number;
  /** null for an add-on (not bookable online). */
  duration_min: number | null;
  bookable_online: boolean;
};

export type Barber = { id: string; name_ar: string };

/** "12:00:00" → "12:00" */
const hhmm = (t: string) => t.slice(0, 5);

export async function getWeek(db: Db): Promise<Week | null> {
  const { data, error } = await db.from('salon_hours').select('weekday, open_time, close_time');
  if (error) {
    logError('salon_hours', error);
    return null;
  }
  const week = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null } as Record<Weekday, DayHours>;
  for (const row of data as { weekday: Weekday; open_time: string; close_time: string }[]) {
    week[row.weekday] = { open: hhmm(row.open_time), close: hhmm(row.close_time) };
  }
  return week;
}

/**
 * «مدّد دوام اليوم» from yesterday to 7 days ahead (salon_extensions()), for «مفتوح الآن». On a read error: none, so the
 * fixed week shows alone and the hours never disappear because of it.
 */
export async function getExtensions(db: Db): Promise<Extensions> {
  const { data, error } = await db.rpc('salon_extensions');
  if (error) {
    logError('salon_extensions', error);
    return {};
  }
  const extensions: Extensions = {};
  for (const row of (data ?? []) as { salon_date: string; close_time: string }[]) extensions[row.salon_date] = hhmm(row.close_time);
  return extensions;
}

/** Active services in the salon's order. Add-ons (bookable_online false) are in the price list, not in booking. */
export async function getServices(db: Db): Promise<SalonService[] | null> {
  const { data, error } = await db
    .from('services')
    .select('id, name_ar, price_ils, duration_min, bookable_online')
    .eq('is_active', true)
    .order('sort');
  if (error) {
    logError('services', error);
    return null;
  }
  return data as SalonService[];
}

export async function getBarbers(db: Db): Promise<Barber[] | null> {
  const { data, error } = await db.from('barbers').select('id, name_ar').eq('is_active', true).order('sort');
  if (error) {
    logError('barbers', error);
    return null;
  }
  return data as Barber[];
}

/* ---------- Catalog (website: src/lib/catalog.ts) ---------- */

export type StockState = 'in' | 'low' | 'out';

/** `icon`: one of the website's category icon names (components/CategoryIcon.tsx); null or unknown draws the perfume. */
export type Category = { id: string; slug: string; name_ar: string; icon: string | null; description_ar: string | null };

/**
 * A published campaign running, or starting within 48 hours (catalog_variant_prices never shows one further ahead).
 * The website's CampaignWindow. The app reads prices live, so price_ils above is already the campaign's while it runs.
 */
export type CampaignWindow = { slug: string; name_ar: string; starts_at: string; ends_at: string };

/**
 * One product as a list shows it. Read live (no cache in the app), so the price is the one now: in a running
 * campaign, the campaign's, with the regular one as compare_at_ils (catalog_variant_prices, the database's rule).
 */
export type ProductCard = {
  id: string;
  slug: string;
  name_ar: string;
  family_ar: string | null;
  volume_ml: number | null;
  image_path: string | null;
  category_id: string;
  kind: 'simple' | 'bundle';
  /** Lowest variant price; `price_varies` shows it as «من ₪ 25». */
  price_ils: number;
  price_varies: boolean;
  /** The price before the discount when every variant costs the same and one of them has it (struck through). */
  compare_at_ils: number | null;
  /** The largest discount among the variants, rounded (‎-25%); «حتى ‎-25%» when the prices vary. */
  discount_pct: number | null;
  /** Best state across the variants: one in stock is enough. */
  stock_state: StockState;
  /** Set when there is nothing to choose (one variant, no options): the card adds it to the cart directly. */
  only_variant: OrderableVariant | null;
  /** «المقاس», «اللون»: chosen on the product page (the card's button says «اختر …» and opens it). */
  option_names: string[];
  created_at: string;
  /** Added within NEW_DAYS: the «جديد» ribbon (a discount's ribbon wins). */
  is_new: boolean;
  /** The product's campaign (the earliest of its variants'), with its largest discount in the campaign. */
  campaign: (CampaignWindow & { discount_pct: number | null }) | null;
};

/** A variant as the cart takes it (the website's OrderableVariant). */
export type OrderableVariant = {
  id: string;
  sku: string;
  /** «أسود، مقاس L»; null for a product's default variant. */
  label_ar: string | null;
  price_ils: number;
  compare_at_ils: number | null;
  stock_state: StockState;
};

/** «جديد»: products added within this many days (the website's NEW_DAYS). */
export const NEW_DAYS = 30;

/** `campaigns`: the campaigns on the shelf (running, or starting within 48 hours), the earliest first. */
export type Catalog = { categories: Category[]; products: ProductCard[]; campaigns: CampaignWindow[] };

type RawVariant = { id: string; sku: string; price_ils: number | null; compare_at_price_ils: number | null; is_active: boolean; sort: number };
type Availability = { variant_id: string; stock_state: StockState; label_ar?: string | null };
type PriceRow = {
  variant_id: string; list_price_ils: number; compare_at_ils: number | null; price_now_ils: number;
  campaign_slug?: string | null; campaign_name_ar?: string | null; campaign_price_ils?: number | null;
  campaign_starts_at?: string | null; campaign_ends_at?: string | null;
};
const PRICE_COLUMNS =
  'variant_id, list_price_ils, compare_at_ils, price_now_ils, campaign_slug, campaign_name_ar, campaign_price_ils, campaign_starts_at, campaign_ends_at';

const PRODUCT_COLUMNS =
  'id, slug, name_ar, family_ar, price_ils, volume_ml, image_path, category_id, kind, sort, created_at';
const VARIANT_COLUMNS = 'id, sku, price_ils, compare_at_price_ils, is_active, sort';
const STATE_RANK: Record<StockState, number> = { in: 0, low: 1, out: 2 };
const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;

/** Each active, available variant's price now and the price before it (null unless really above). */
function variantPrices(raw: RawVariant[], productPrice: number, availability: Map<string, Availability>, prices: Map<string, PriceRow>) {
  return raw
    .filter((v) => v.is_active && availability.has(v.id))
    .sort(bySort)
    .map((v) => {
      const row = prices.get(v.id);
      const list = row?.list_price_ils ?? v.price_ils ?? productPrice;
      const listCompare = row
        ? row.compare_at_ils
        : v.compare_at_price_ils != null && v.compare_at_price_ils > list
          ? v.compare_at_price_ils
          : null;
      const now = row?.price_now_ils ?? list;
      const a = availability.get(v.id)!;
      const campaign =
        row?.campaign_slug && row.campaign_price_ils != null && row.campaign_starts_at && row.campaign_ends_at
          ? {
              slug: row.campaign_slug,
              name_ar: row.campaign_name_ar ?? '',
              starts_at: row.campaign_starts_at,
              ends_at: row.campaign_ends_at,
              price: row.campaign_price_ils,
            }
          : null;
      return {
        id: v.id, sku: v.sku, label: a.label_ar ?? null, price: now, compare: now < list ? list : listCompare, state: a.stock_state,
        list, campaign,
      };
    });
}

/**
 * The product's campaign, the earliest of its variants' (the website's cardViews), and its largest discount in it:
 * each variant in that campaign at the campaign's price against its regular one.
 */
function campaignOf(variants: ReturnType<typeof variantPrices>): ProductCard['campaign'] {
  const first = variants
    .map((v) => v.campaign)
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  if (!first) return null;
  const discounts = variants.flatMap((v) =>
    v.campaign?.slug === first.slug && v.campaign.price < v.list ? [discountPct(v.campaign.price, v.list)] : [],
  );
  const { slug, name_ar, starts_at, ends_at } = first;
  return { slug, name_ar, starts_at, ends_at, discount_pct: discounts.length ? Math.max(...discounts) : null };
}

/** Active categories and products as anon: the same for every visitor. Null when it couldn't load. */
export async function getCatalog(db: Db): Promise<Catalog | null> {
  const [categories, products] = await Promise.all([
    db.from('categories').select('id, slug, name_ar, icon, description_ar').eq('is_active', true).order('sort'),
    db
      .from('products')
      // FK hint: bundle_items / order_items link products and variants too, so a plain embed would be ambiguous.
      .select(`${PRODUCT_COLUMNS}, product_variants!product_variants_product_id_fkey (${VARIANT_COLUMNS}), product_options (name_ar, sort)`)
      .eq('is_active', true)
      .order('sort'),
  ]);
  if (categories.error || products.error) {
    logError('catalog', (categories.error ?? products.error)!);
    return null;
  }

  type Row = {
    id: string; slug: string; name_ar: string; family_ar: string | null; price_ils: number; volume_ml: number | null;
    image_path: string | null; category_id: string; kind: 'simple' | 'bundle'; sort: number; created_at: string;
    product_variants: RawVariant[]; product_options: { name_ar: string; sort: number }[];
  };
  const rows = products.data as Row[];
  const productIds = rows.map((p) => p.id);
  const variantIds = rows.flatMap((p) => p.product_variants.map((v) => v.id));
  const [availability, prices] = await Promise.all([
    productIds.length
      ? db.from('variant_availability').select('variant_id, stock_state, label_ar').in('product_id', productIds)
      : Promise.resolve({ data: [], error: null }),
    variantIds.length
      ? db.rpc('catalog_variant_prices').select(PRICE_COLUMNS).in('variant_id', variantIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (availability.error || prices.error) {
    logError('catalog availability / prices', (availability.error ?? prices.error)!);
    return null;
  }
  const availabilityMap = new Map((availability.data as Availability[]).map((a) => [a.variant_id, a]));
  const priceMap = new Map((prices.data as PriceRow[]).map((r) => [r.variant_id, r]));

  const newSince = Date.now() - NEW_DAYS * 86_400_000;
  // Only products in an active category; grouped by category order, then product sort.
  const rank = new Map(categories.data.map((c, i) => [c.id, i]));
  const cards: ProductCard[] = rows
    .filter((p) => rank.has(p.category_id))
    .sort((a, b) => rank.get(a.category_id)! - rank.get(b.category_id)! || a.sort - b.sort)
    .map((p) => {
      const variants = variantPrices(p.product_variants, p.price_ils, availabilityMap, priceMap);
      const all = variants.map((v) => v.price);
      const varies = new Set(all).size > 1;
      const discounts = variants.flatMap((v) => (v.compare && v.compare > v.price ? [discountPct(v.price, v.compare)] : []));
      const optionNames = [...p.product_options].sort(bySort).map((o) => o.name_ar);
      const single = variants.length === 1 && optionNames.length === 0 ? variants[0] : null;
      return {
        id: p.id,
        slug: p.slug,
        name_ar: p.name_ar,
        family_ar: p.family_ar,
        volume_ml: p.volume_ml,
        image_path: p.image_path,
        category_id: p.category_id,
        kind: p.kind,
        price_ils: all.length ? Math.min(...all) : p.price_ils,
        price_varies: varies,
        compare_at_ils: varies
          ? null
          : variants.reduce<number | null>((m, v) => (v.compare && v.compare > v.price && v.compare > (m ?? 0) ? v.compare : m), null),
        discount_pct: discounts.length ? Math.max(...discounts) : null,
        stock_state: variants.length
          ? variants.reduce<StockState>((best, v) => (STATE_RANK[v.state] < STATE_RANK[best] ? v.state : best), 'out')
          : 'out',
        only_variant: single && {
          id: single.id,
          sku: single.sku,
          label_ar: single.label,
          price_ils: single.price,
          compare_at_ils: single.compare,
          stock_state: single.state,
        },
        option_names: optionNames,
        created_at: p.created_at,
        is_new: Date.parse(p.created_at) >= newSince,
        campaign: campaignOf(variants),
      };
    });
  const campaigns = new Map<string, CampaignWindow>();
  for (const c of cards) {
    if (c.campaign && !campaigns.has(c.campaign.slug)) {
      const { slug, name_ar, starts_at, ends_at } = c.campaign;
      campaigns.set(slug, { slug, name_ar, starts_at, ends_at });
    }
  }
  return {
    categories: categories.data as Category[],
    products: cards,
    campaigns: [...campaigns.values()].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
  };
}

/** The categories that have a product on the shop, with how many, in their order (the website's categoryTiles). */
export function categoryTiles({ categories, products }: Catalog): (Category & { count: number })[] {
  const count = new Map<string, number>();
  for (const p of products) count.set(p.category_id, (count.get(p.category_id) ?? 0) + 1);
  return categories.flatMap((c) => (count.get(c.id) ? [{ ...c, count: count.get(c.id)! }] : []));
}

/* ---------- One product (website: loadProduct in src/lib/catalog.ts) ---------- */

export type OptionValue = { id: string; label_ar: string; hex: string | null };
export type ProductOption = { id: string; name_ar: string; kind: 'size' | 'color' | 'text'; values: OptionValue[] };

export type Variant = {
  id: string;
  sku: string;
  option_value_ids: string[];
  /** «أسود، مقاس L»; null for a product's default variant. */
  label_ar: string | null;
  /** The price now (a running campaign's, when there is one). */
  price_ils: number;
  /** The price before it, only when it is above price_ils. */
  compare_at_ils: number | null;
  stock_state: StockState;
};

export type BundleLine = { qty: number; slug: string | null; name_ar: string; label_ar: string | null; unit_price_ils: number };

export type ProductDetail = Omit<ProductCard, 'only_variant' | 'option_names' | 'is_new' | 'campaign'> & {
  description_ar: string | null;
  category: { slug: string; name_ar: string } | null;
  options: ProductOption[];
  variants: Variant[];
  /** Bundles only: what is inside, with each piece's own price. */
  bundle: BundleLine[] | null;
};

/** The variant a product page opens on: the first in stock, otherwise the first. */
export const initialVariant = (product: ProductDetail): Variant | undefined =>
  product.variants.find((v) => v.stock_state !== 'out') ?? product.variants[0];

async function bundleLines(db: Db, bundleId: string): Promise<BundleLine[] | null> {
  const { data, error } = await db
    .from('bundle_items')
    .select(
      'qty, sort, variant_id, variant:product_variants!bundle_items_variant_id_fkey (price_ils, product:products!product_variants_product_id_fkey (slug, name_ar, price_ils))',
    )
    .eq('bundle_product_id', bundleId)
    .order('sort');
  if (error) {
    logError('bundle_items', error);
    return null;
  }
  type Row = {
    qty: number; variant_id: string;
    variant: { price_ils: number | null; product: { slug: string; name_ar: string; price_ils: number } | null } | null;
  };
  const rows = data as unknown as Row[];
  const labels = rows.length
    ? await db.from('variant_availability').select('variant_id, label_ar').in('variant_id', rows.map((r) => r.variant_id))
    : { data: [], error: null };
  if (labels.error) {
    logError('bundle labels', labels.error);
    return null;
  }
  const labelById = new Map((labels.data as { variant_id: string; label_ar: string | null }[]).map((l) => [l.variant_id, l.label_ar]));
  // A piece hidden from the public still shows as a line; the bundle is «نفدت» anyway.
  return rows.map((r) => ({
    qty: r.qty,
    slug: r.variant?.product?.slug ?? null,
    name_ar: r.variant?.product?.name_ar ?? 'قطعة غير متوفرة حالياً',
    label_ar: labelById.get(r.variant_id) ?? null,
    unit_price_ils: r.variant ? (r.variant.price_ils ?? r.variant.product?.price_ils ?? 0) : 0,
  }));
}

/** One active product with its options, variants and (for a bundle) contents. 'missing' when there is no such product. */
export async function getProduct(db: Db, slug: string): Promise<ProductDetail | 'missing' | null> {
  const { data, error } = await db
    .from('products')
    .select(
      `${PRODUCT_COLUMNS}, description_ar, category:categories (slug, name_ar),
       product_variants!product_variants_product_id_fkey (id, sku, option_value_ids, price_ils, compare_at_price_ils, is_active, sort),
       product_options (id, name_ar, kind, sort, product_option_values (id, label_ar, hex, sort))`,
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) {
    logError('product', error);
    return null;
  }
  if (!data) return 'missing';

  type RawFull = RawVariant & { sku: string; option_value_ids: string[] };
  type Row = {
    id: string; slug: string; name_ar: string; family_ar: string | null; price_ils: number; volume_ml: number | null;
    image_path: string | null; category_id: string; kind: 'simple' | 'bundle'; created_at: string; description_ar: string | null;
    category: { slug: string; name_ar: string } | null; product_variants: RawFull[];
    product_options: { id: string; name_ar: string; kind: ProductOption['kind']; sort: number; product_option_values: (OptionValue & { sort: number })[] }[];
  };
  const p = data as unknown as Row;
  const variantIds = p.product_variants.map((v) => v.id);
  const [availability, prices, bundle] = await Promise.all([
    db.from('variant_availability').select('variant_id, stock_state, label_ar').eq('product_id', p.id),
    variantIds.length
      ? db.rpc('catalog_variant_prices').select('variant_id, list_price_ils, compare_at_ils, price_now_ils').in('variant_id', variantIds)
      : Promise.resolve({ data: [], error: null }),
    p.kind === 'bundle' ? bundleLines(db, p.id) : Promise.resolve(null),
  ]);
  if (availability.error || prices.error || (p.kind === 'bundle' && bundle === null)) {
    if (availability.error || prices.error) logError('product details', (availability.error ?? prices.error)!);
    return null;
  }
  const availabilityMap = new Map(
    (availability.data as (Availability & { label_ar: string | null })[]).map((a) => [a.variant_id, a]),
  );
  const priceMap = new Map((prices.data as PriceRow[]).map((r) => [r.variant_id, r]));
  const priced = variantPrices(p.product_variants, p.price_ils, availabilityMap, priceMap);
  const raw = p.product_variants.filter((v) => v.is_active && availabilityMap.has(v.id)).sort(bySort);
  const variants: Variant[] = raw.map((v, i) => ({
    id: v.id,
    sku: v.sku,
    option_value_ids: v.option_value_ids,
    label_ar: availabilityMap.get(v.id)!.label_ar,
    price_ils: priced[i].price,
    compare_at_ils: priced[i].compare,
    stock_state: priced[i].state,
  }));
  const all = variants.map((v) => v.price_ils);
  const varies = new Set(all).size > 1;
  const discounts = variants.flatMap((v) => (v.compare_at_ils && v.compare_at_ils > v.price_ils ? [discountPct(v.price_ils, v.compare_at_ils)] : []));

  return {
    id: p.id,
    slug: p.slug,
    name_ar: p.name_ar,
    family_ar: p.family_ar,
    volume_ml: p.volume_ml,
    image_path: p.image_path,
    category_id: p.category_id,
    kind: p.kind,
    created_at: p.created_at,
    description_ar: p.description_ar,
    category: p.category,
    price_ils: all.length ? Math.min(...all) : p.price_ils,
    price_varies: varies,
    compare_at_ils: varies ? null : (variants.find((v) => v.compare_at_ils)?.compare_at_ils ?? null),
    discount_pct: discounts.length ? Math.max(...discounts) : null,
    stock_state: variants.length
      ? variants.reduce<StockState>((best, v) => (STATE_RANK[v.stock_state] < STATE_RANK[best] ? v.stock_state : best), 'out')
      : 'out',
    options: [...p.product_options].sort(bySort).map((o) => ({
      id: o.id,
      name_ar: o.name_ar,
      kind: o.kind,
      values: [...o.product_option_values].sort(bySort).map(({ id, label_ar, hex }) => ({ id, label_ar, hex })),
    })),
    variants,
    bundle,
  };
}

/* ---------- The cart's prices now (website: cartPrices in src/app/(site)/cart/actions.ts) ---------- */

export type CartPrice = { id: string; price_ils: number; compare_at_ils: number | null; available: boolean };

/**
 * The prices now for the cart's variants, from the database's one rule (cart_prices, anon, never cached). The order
 * sheet compares them with the prices kept in the cart when it opens and before sending. Null when it couldn't load.
 */
export async function getCartPrices(db: Db, variantIds: string[]): Promise<CartPrice[] | null> {
  const ids = [...new Set(variantIds)];
  if (ids.length === 0 || ids.length > 30) return null;
  const { data, error } = await db.rpc('cart_prices', { p_variant_ids: ids });
  if (error) {
    logError('cart_prices', error);
    return null;
  }
  type Row = { variant_id: string; price_ils: number; was_ils: number | null; is_available: boolean };
  return (data as Row[]).map((r) => ({ id: r.variant_id, price_ils: r.price_ils, compare_at_ils: r.was_ils, available: r.is_available }));
}

/* ---------- Booking: free times (website: src/app/(site)/booking/actions.ts) ---------- */

/**
 * The free times for a service and a barber, never cached: asked on every choice. With the session when there is
 * one, so booking_availability marks the days the customer already has a booking (`mine`). With a second service
 * (two services in one booking): the starts where both fit one after the other (booking_availability_pair).
 */
export async function getAvailability(
  db: Db,
  serviceId: string,
  barberId: string,
  secondServiceId: string | null = null,
): Promise<AvailabilityDay[] | null> {
  if (secondServiceId === serviceId) return null;
  const { data, error } = secondServiceId
    ? await db.rpc('booking_availability_pair', {
        p_first_service_id: serviceId,
        p_second_service_id: secondServiceId,
        p_barber_id: barberId,
      })
    : await db.rpc('booking_availability', { p_service_id: serviceId, p_barber_id: barberId });
  if (error) {
    logError(secondServiceId ? 'booking_availability_pair' : 'booking_availability', error);
    return null;
  }
  return data as AvailabilityDay[];
}

/* ---------- «بياناتي» (website: updateProfile in src/app/(site)/account/actions.ts) ---------- */

export type Profile = { full_name: string | null; area: string | null; phone: string | null };

export async function getMyProfile(db: Db, userId: string): Promise<Profile | null> {
  const { data, error } = await db.from('profiles').select('full_name, area, phone').eq('id', userId).maybeSingle();
  if (error) {
    logError('profile', error);
    return null;
  }
  return (data as Profile | null) ?? { full_name: null, area: null, phone: null };
}

/** Another account has this number (profiles_phone_national_key): said plainly, never which account. */
export const PHONE_TAKEN = 'لهذا الرقم حساب آخر عندنا. إذا كان الرقم لك، تواصل مع الصالون.';

export type ProfileResult = { ok: true } | { ok: false; error: string; field?: 'full_name' | 'area' | 'phone' };

/**
 * Saves «بياناتي»: the name, the area (optional) and the number, checked in the website's order (updateProfile).
 * `phone` is the full form from the phone field; the profiles trigger checks it again.
 */
export async function updateMyProfile(
  db: Db,
  userId: string,
  input: { full_name: string; area: string; phone: string },
): Promise<ProfileResult> {
  const full_name = input.full_name.trim();
  if (full_name.length < 1 || full_name.length > 80) return { ok: false, error: 'اكتب اسمك (حتى 80 حرفاً).', field: 'full_name' };
  const area = input.area.trim();
  if (area.length > 80) return { ok: false, error: 'المنطقة طويلة. اكتبها في 80 حرفاً على الأكثر.', field: 'area' };
  const phone = normalizeMobile(input.phone.trim());
  if (!phone) return { ok: false, error: PHONE_MESSAGES[phoneProblem(input.phone) ?? 'number'], field: 'phone' };

  const { error } = await db.from('profiles').update({ full_name, area: area || null, phone }).eq('id', userId);
  if (error && error.code === '23505' && (error.message ?? '').includes('profiles_phone_national_key')) {
    return { ok: false, error: PHONE_TAKEN, field: 'phone' };
  }
  if (error) {
    logError('updateProfile', error);
    return { ok: false, error: 'تعذّر حفظ بياناتك الآن. حاول مرة أخرى بعد قليل.' };
  }
  return { ok: true };
}

/* ---------- «مواعيدي» (website: src/components/booking/MyBookings.tsx) ---------- */

export type MyBooking = {
  id: string;
  code: string;
  status: BookingStatus;
  /** ISO start, from the `during` range. */
  starts_at: string;
  barber_id: string;
  barber_name_ar: string | null;
  reschedule_count: number;
  service_name_ar: string;
  price_ils: number;
  cancelled_by: 'customer' | 'salon' | 'system' | null;
  cancel_reason: string | null;
  booking_group_id: string | null;
  booking_group_pos: number | null;
};

/** The caller's last 30 bookings (RLS returns only theirs; the user_id filter is for the index). */
export async function getMyBookings(db: Db, userId: string): Promise<MyBooking[] | null> {
  const { data, error } = await db
    .from('bookings')
    .select(
      'id, code, status, during, barber_id, reschedule_count, service_name_ar, price_ils, cancelled_by, cancel_reason, booking_group_id, booking_group_pos, barbers (name_ar)',
    )
    .eq('user_id', userId)
    .order('salon_date', { ascending: false })
    .limit(30);
  if (error) {
    logError('my bookings', error);
    return null;
  }
  type Row = Omit<MyBooking, 'starts_at' | 'barber_name_ar'> & { during: string; barbers: { name_ar: string } | null };
  return (data as unknown as Row[]).map(({ during, barbers, ...r }) => ({
    ...r,
    starts_at: rangeStart(during),
    barber_name_ar: barbers?.name_ar ?? null,
  }));
}

/** The open no-show flag («تخلّف عن موعد»), or null. */
export async function getMyFlag(db: Db, userId: string): Promise<{ flagged_at: string } | null> {
  const { data, error } = await db
    .from('account_flags')
    .select('flagged_at')
    .eq('user_id', userId)
    .is('cleared_at', null)
    .maybeSingle();
  if (error) {
    logError('account_flags', error);
    return null;
  }
  return data as { flagged_at: string } | null;
}

/* ---------- Cancel and move (website: cancelMyBooking / rescheduleMyBooking, CancelBooking.tsx) ---------- */

export type CancelResult = { done: true } | { done: false; error: 'too_late' | 'changed' | 'failed' };

export const CANCEL_MESSAGES = {
  too_late: 'الإلغاء وتغيير الوقت من الموقع يتوقفان قبل الموعد بساعتين. إذا لم تستطع الحضور تواصل مع الصالون.',
  changed: 'تغيّرت حالة هذا الموعد. حدّث الصفحة لترى حالته الآن.',
  failed: 'تعذّر إلغاء الموعد الآن. حاول مرة أخرى بعد قليل.',
} as const;

/** «ألغِ الموعد». cancel_my_booking() checks ownership and the 2-hour limit. The first of two services cancels both. */
export async function cancelMyBooking(db: Db, bookingId: string): Promise<CancelResult> {
  const { error } = await db.rpc('cancel_my_booking', { p_booking_id: bookingId });
  if (!error) return { done: true };
  if (error.code === 'P0024') return { done: false, error: 'too_late' };
  if (error.code === 'P0006' || error.code === 'P0028') return { done: false, error: 'changed' };
  logError('cancelMyBooking', error);
  return { done: false, error: 'failed' };
}

/** Why a move can't happen, from reschedule_booking() / booking_reschedule_options(). */
export type RescheduleRefusal = 'too_late' | 'limit' | 'changed' | 'blocked' | 'taken' | 'day_taken' | 'group' | 'failed';

/** P0064: the same sentence wherever a two-service booking can't be moved. */
export const GROUP_NO_MOVE = 'حجز بخدمتين ما بيتغيّر وقته، بتقدر تلغيه وتحجز من جديد.';

/** What the sheet says about a refusal. `closed`: moving is no longer possible for this booking. */
export const RESCHEDULE_MESSAGES: Record<RescheduleRefusal, { text: string; closed?: boolean }> = {
  too_late: { text: 'ما بتقدر تغيّر الوقت أقل من ساعتين قبل الموعد.', closed: true },
  limit: { text: 'غيّرت وقت هالموعد مرتين، فما بتقدر تغيّره مرة ثالثة.', closed: true },
  changed: { text: 'تغيّرت حالة هذا الموعد. حدّث الصفحة لترى حالته الآن.', closed: true },
  blocked: { text: 'لا يمكن تغيير الموعد من حسابك الآن. تواصل مع الصالون.', closed: true },
  taken: { text: 'هالوقت ما عاد متاح. اختر وقت ثاني.' },
  day_taken: { text: 'عندك موعد ثاني بهاليوم. اختر يوم ثاني.' },
  group: { text: GROUP_NO_MOVE, closed: true },
  failed: { text: 'تعذّر تغيير الوقت الآن. حاول مرة ثانية بعد شوي.' },
};

function refusal(error: { code?: string; message?: string }, where: string): RescheduleRefusal {
  switch (error.code) {
    case 'P0061':
      return 'too_late';
    case 'P0062':
      return 'limit';
    case 'P0059':
    case 'P0060':
      return 'changed';
    case 'P0029':
      return 'blocked';
    case 'P0020':
    case 'P0021':
    case 'P0027':
    case 'P0063':
      return 'taken';
    case 'P0022':
      return 'day_taken';
    case 'P0064':
      return 'group';
  }
  if (error.code === '22023' && (error.message ?? '').includes('start_off_grid')) return 'taken';
  logError(where, error);
  return 'failed';
}

/** «بدك تغيّر الوقت؟»: the days and free times this booking can move to, for its barber (null) or another one. */
export async function getRescheduleOptions(
  db: Db,
  bookingId: string,
  barberId: string | null,
): Promise<{ days: RescheduleDay[] } | { error: RescheduleRefusal }> {
  const { data, error } = await db.rpc('booking_reschedule_options', { p_booking_id: bookingId, p_barber_id: barberId });
  if (error) return { error: refusal(error, 'booking_reschedule_options') };
  return { days: data as RescheduleDay[] };
}

export type RescheduleResult = { ok: true; starts_at: string; barber_name_ar: string } | { ok: false; error: RescheduleRefusal };

/** Moves the booking. `key`: one per chosen time, so a retry of the same choice gets the same answer. */
export async function rescheduleMyBooking(
  db: Db,
  input: { bookingId: string; barberId: string; startsAt: string; key: string },
): Promise<RescheduleResult> {
  const { data, error } = await db
    .rpc('reschedule_booking', {
      p_booking_id: input.bookingId,
      p_barber_id: input.barberId,
      p_start: input.startsAt,
      p_idempotency_key: input.key,
    })
    .maybeSingle<{ starts_at: string; barber_name_ar: string }>();
  if (error) return { ok: false, error: refusal(error, 'reschedule_booking') };
  if (!data) return { ok: false, error: 'failed' };
  return { ok: true, starts_at: data.starts_at, barber_name_ar: data.barber_name_ar };
}

/* ---------- «زباينا المرتّبين» (website: src/lib/gallery.ts, src/lib/gallery-items.ts) ---------- */

export type GalleryAspect = '9:16' | '4:5' | '1:1';

/** The home screen shows the section only from this many items in the row (the website's GALLERY_MIN). */
export const GALLERY_MIN = 3;

export type GalleryItem = {
  id: string;
  kind: 'image' | 'video';
  aspect: GalleryAspect;
  /** The photo (1600px WebP) or the video (H.264 MP4, silent). */
  src: string;
  /** Video only: its poster (1080px WebP). */
  poster: string | null;
  /** 480px WebP: the photo, or the video's poster. */
  sm: string;
  width: number;
  height: number;
  /** «خلفية»: a photo shown behind the section, not a card in the row. */
  backdrop: boolean;
};

/** A file in the public `gallery` bucket. */
export const galleryFileUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/gallery/${path}`;

/** The published gallery in the owner's order (RLS returns published rows only to anon), or null. */
export async function getGallery(db: Db): Promise<GalleryItem[] | null> {
  const { data, error } = await db
    .from('gallery_items')
    .select('id, kind, aspect, storage_path, poster_path, sm_path, width, height, is_backdrop')
    .order('sort_order')
    .order('created_at');
  if (error) {
    logError('gallery_items', error);
    return null;
  }
  type Row = {
    id: string; kind: 'image' | 'video'; aspect: GalleryAspect; storage_path: string; poster_path: string | null;
    sm_path: string; width: number; height: number; is_backdrop: boolean;
  };
  return (data as Row[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    aspect: r.aspect,
    src: galleryFileUrl(r.storage_path),
    poster: r.poster_path ? galleryFileUrl(r.poster_path) : null,
    sm: galleryFileUrl(r.sm_path),
    width: r.width,
    height: r.height,
    backdrop: r.is_backdrop,
  }));
}

/** The cards in the row (and the full-screen viewer): everything but the «خلفية» photos. GALLERY_MIN counts these. */
export const rowItems = (items: GalleryItem[]) => items.filter((i) => !i.backdrop);

/** The «خلفية» photos behind the section. */
export const backdropPhotos = (items: GalleryItem[]) => items.filter((i) => i.backdrop && i.kind === 'image');
