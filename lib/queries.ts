import type { SupabaseClient } from '@supabase/supabase-js';
import type { AvailabilityDay, BookingStatus, RescheduleDay } from './bookings';
import { rangeStart } from './bookings';
import { discountPct } from './format';
import { PHONE_MESSAGES, normalizeMobile, phoneProblem } from './phone';
import type { DayHours, Week, Weekday } from './salon';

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

export type Category = { id: string; slug: string; name_ar: string; description_ar: string | null };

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
  /** «المقاس», «اللون»: chosen on the product page (on the website, from «اطلب»). */
  option_names: string[];
  created_at: string;
};

export type Catalog = { categories: Category[]; products: ProductCard[] };

type RawVariant = { id: string; price_ils: number | null; compare_at_price_ils: number | null; is_active: boolean; sort: number };
type Availability = { variant_id: string; stock_state: StockState };
type PriceRow = { variant_id: string; list_price_ils: number; compare_at_ils: number | null; price_now_ils: number };

const PRODUCT_COLUMNS =
  'id, slug, name_ar, family_ar, price_ils, volume_ml, image_path, category_id, kind, sort, created_at';
const VARIANT_COLUMNS = 'id, price_ils, compare_at_price_ils, is_active, sort';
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
      return { price: now, compare: now < list ? list : listCompare, state: availability.get(v.id)!.stock_state };
    });
}

/** Active categories and products as anon: the same for every visitor. Null when it couldn't load. */
export async function getCatalog(db: Db): Promise<Catalog | null> {
  const [categories, products] = await Promise.all([
    db.from('categories').select('id, slug, name_ar, description_ar').eq('is_active', true).order('sort'),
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
      ? db.from('variant_availability').select('variant_id, stock_state').in('product_id', productIds)
      : Promise.resolve({ data: [], error: null }),
    variantIds.length
      ? db
          .rpc('catalog_variant_prices')
          .select('variant_id, list_price_ils, compare_at_ils, price_now_ils')
          .in('variant_id', variantIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (availability.error || prices.error) {
    logError('catalog availability / prices', (availability.error ?? prices.error)!);
    return null;
  }
  const availabilityMap = new Map((availability.data as Availability[]).map((a) => [a.variant_id, a]));
  const priceMap = new Map((prices.data as PriceRow[]).map((r) => [r.variant_id, r]));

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
        option_names: [...p.product_options].sort(bySort).map((o) => o.name_ar),
        created_at: p.created_at,
      };
    });
  return { categories: categories.data as Category[], products: cards };
}

/* ---------- Booking: free times (website: src/app/(site)/booking/actions.ts) ---------- */

/**
 * The free times for a service and a barber, never cached: asked on every choice. With the session when there is
 * one, so booking_availability marks the days the customer already has a booking (`mine`).
 */
export async function getAvailability(db: Db, serviceId: string, barberId: string): Promise<AvailabilityDay[] | null> {
  const { data, error } = await db.rpc('booking_availability', { p_service_id: serviceId, p_barber_id: barberId });
  if (error) {
    logError('booking_availability', error);
    return null;
  }
  return data as AvailabilityDay[];
}

/* ---------- «بياناتي» (website: updateProfile in src/app/(site)/account/actions.ts) ---------- */

export type Profile = { full_name: string | null; phone: string | null };

export async function getMyProfile(db: Db, userId: string): Promise<Profile | null> {
  const { data, error } = await db.from('profiles').select('full_name, phone').eq('id', userId).maybeSingle();
  if (error) {
    logError('profile', error);
    return null;
  }
  return (data as Profile | null) ?? { full_name: null, phone: null };
}

/** Another account has this number (profiles_phone_national_key): said plainly, never which account. */
export const PHONE_TAKEN = 'لهذا الرقم حساب آخر عندنا. إذا كان الرقم لك، تواصل مع الصالون.';

export type ProfileResult = { ok: true } | { ok: false; error: string; field?: 'full_name' | 'phone' };

/**
 * Saves the name and the number (customers may update full_name, area and phone; the app shows the first two and
 * leaves area as it is). `phone` is the full form from the phone field; the profiles trigger checks it again.
 */
export async function updateMyProfile(db: Db, userId: string, input: { full_name: string; phone: string }): Promise<ProfileResult> {
  const full_name = input.full_name.trim();
  if (full_name.length < 1 || full_name.length > 80) return { ok: false, error: 'اكتب اسمك (حتى 80 حرفاً).', field: 'full_name' };
  const phone = normalizeMobile(input.phone.trim());
  if (!phone) return { ok: false, error: PHONE_MESSAGES[phoneProblem(input.phone) ?? 'number'], field: 'phone' };

  const { error } = await db.from('profiles').update({ full_name, phone }).eq('id', userId);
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
