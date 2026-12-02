import type { PlacedBooking } from './bookings';
import { SITE_URL } from './config';
import { PHONE_MESSAGES } from './phone';
import type { PlacedOrder } from './whatsapp';
import { supabase } from './supabase';
import { signOutLocal } from './session';

/*
  The website's five mobile endpoints, in one place, as ../Adli/docs/MOBILE-API.md sets them:

    POST /api/mobile/auth/sign-in    { phone, password }                         → 200 tokens · 404 no_account · 401 wrong_password
    POST /api/mobile/auth/sign-up    { fullName, phone, password, email }        → 201 tokens
    POST /api/mobile/orders          { idempotencyKey, name, area, phone, items: [{variantId, qty}] }  → 201 the order
    POST /api/mobile/bookings        { idempotencyKey, serviceId, secondServiceId, barberId, startsAt, name, phone }
                                                                                 → 201 the booking (with `parts` for two)
    POST /api/mobile/account/delete  { confirm: true }                           → 200 { deleted: true, bookings_cancelled }

  All JSON; every error is { error: "<code>" } (bookings and orders keep their extra fields). Signed-in calls send
  `Authorization: Bearer <access_token>` from the Supabase session (orders only when signed in: a guest orders too).
  401 { error: "sign_in" } means the token is missing, malformed or expired: the session is refreshed once
  (supabase.auth.refreshSession()) and the call retried; a second 401 is `sign_in`, and the customer is asked to sign
  in again. The tokens from sign-in / sign-up go to supabase.auth.setSession(), so the app's client holds the session
  from then on. Every refusal is mapped to the website's Arabic words; `network` means the request didn't come back.
*/

type Tokens = { access_token: string; refresh_token: string; expires_at: number; user_id: string };

type Answer = { status: number; body: unknown } | { status: 0; body: null };

async function post(path: string, body: unknown, accessToken?: string): Promise<Answer> {
  try {
    const res = await fetch(`${SITE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}

/** A 401 with { error: "sign_in" }: the token wasn't accepted. */
const signInAnswer = (answer: Answer) =>
  answer.status === 401 && (answer.body as { error?: unknown } | null)?.error === 'sign_in';

/**
 * A signed-in call: with the current token; on 401 sign_in the session is refreshed once and the call retried with
 * the new token. `token: null` when there is no session at all (or the refresh failed): the caller decides.
 * `optional`: a guest may call it without a token (orders).
 */
async function postAs(path: string, body: unknown, optional = false): Promise<Answer | { status: 'no_session' }> {
  const token = await accessToken();
  if (!token) return optional ? post(path, body) : { status: 'no_session' };
  const first = await post(path, body, token);
  if (!signInAnswer(first)) return first;
  const { data, error } = await supabase.auth.refreshSession();
  const fresh = data.session?.access_token;
  if (error || !fresh) return first;
  return post(path, body, fresh);
}

/** The error code an endpoint answered, or `failed` when the body isn't one we know. */
function errorOf<E extends string>(answer: Answer, known: readonly E[]): E | 'failed' {
  const code = (answer.body as { error?: unknown } | null)?.error;
  return typeof code === 'string' && (known as readonly string[]).includes(code) ? (code as E) : 'failed';
}

/** The current access token, or null when signed out. getSession() renews an expired one first. */
async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** The website's general messages (src/lib/auth/errors.ts and the booking page). */
const NETWORK = 'تعذّر الاتصال. تأكد من اتصالك بالإنترنت ثم حاول من جديد.';
const RATE_LIMITED = 'طلبات كثيرة في وقت قصير. انتظر دقيقة ثم حاول من جديد.';
const UNEXPECTED = 'حدث خطأ غير متوقع. تأكد من اتصالك بالإنترنت ثم حاول من جديد.';

/* ---------- Sign in / sign up ---------- */

async function startSession(answer: Answer): Promise<boolean> {
  const t = answer.body as Partial<Tokens> | null;
  if (!t?.access_token || !t.refresh_token) return false;
  const { error } = await supabase.auth.setSession({ access_token: t.access_token, refresh_token: t.refresh_token });
  return !error;
}

const SIGN_IN_ERRORS = ['phone_invalid', 'invalid', 'no_account', 'wrong_password', 'rate_limited', 'failed'] as const;
export type SignInError = (typeof SIGN_IN_ERRORS)[number] | 'network';

export const SIGN_IN_MESSAGES: Record<SignInError, string> = {
  phone_invalid: PHONE_MESSAGES.number,
  invalid: PHONE_MESSAGES.number,
  // The website then opens sign-up with the number filled in, under the owner's words:
  no_account: 'شكلك نسيت تسجل / سجل اول مرة من هان',
  wrong_password: 'كلمة المرور غير صحيحة.',
  rate_limited: RATE_LIMITED,
  failed: UNEXPECTED,
  network: NETWORK,
};

/** `phone`: the national number (nationalMobile), as the website's sign-in sends it. */
export async function signIn(input: { phone: string; password: string }): Promise<{ ok: true } | { ok: false; error: SignInError }> {
  const answer = await post('/api/mobile/auth/sign-in', input);
  if (answer.status === 0) return { ok: false, error: 'network' };
  if (answer.status === 200) return (await startSession(answer)) ? { ok: true } : { ok: false, error: 'failed' };
  return { ok: false, error: errorOf(answer, SIGN_IN_ERRORS) };
}

const SIGN_UP_ERRORS = ['phone_invalid', 'invalid', 'phone_taken', 'email_exists', 'rate_limited', 'failed'] as const;
export type SignUpError = (typeof SIGN_UP_ERRORS)[number] | 'network';

export const SIGN_UP_MESSAGES: Record<SignUpError, string> = {
  phone_invalid: PHONE_MESSAGES.number,
  invalid: UNEXPECTED,
  phone_taken: 'لهذا الرقم حساب عندنا.',
  // The website offers «ادخل بالإيميل» here; the app signs in by number only, so it says what to do instead.
  email_exists: 'لهذا البريد حساب عندنا من قبل. اترك البريد فارغاً، أو تواصل مع الصالون.',
  rate_limited: RATE_LIMITED,
  failed: UNEXPECTED,
  network: NETWORK,
};

/** `phone`: the full form from the phone field (+9705… / +9725…). `email` optional, only to recover the password. */
export async function signUp(input: {
  fullName: string;
  phone: string;
  password: string;
  email?: string;
}): Promise<{ ok: true } | { ok: false; error: SignUpError }> {
  const answer = await post('/api/mobile/auth/sign-up', { ...input, email: input.email?.trim() || undefined });
  if (answer.status === 0) return { ok: false, error: 'network' };
  if (answer.status === 201 || answer.status === 200) {
    return (await startSession(answer)) ? { ok: true } : { ok: false, error: 'failed' };
  }
  return { ok: false, error: errorOf(answer, SIGN_UP_ERRORS) };
}

/* ---------- Orders (website: POST /api/orders, src/app/api/orders/route.ts) ---------- */

/** The route's refusals (its OrderError). */
export type OrderRefusal =
  | { error: 'invalid'; field?: 'name' | 'phone' | 'items' }
  /** `id` is the variant id; `name_ar` is the product with its variant («طاقية أسود، مقاس L»). */
  | { error: 'unavailable'; products: { id: string; name_ar: string | null }[] }
  | { error: 'rate_limited' }
  /** The salon blocked this account; ordering signed out (as a guest) still works. */
  | { error: 'blocked' }
  /** A token was sent but isn't valid, even after a refresh: sign in again (never a silent guest order). */
  | { error: 'sign_in' }
  | { error: 'failed' }
  | { error: 'network' };

export type OrderResult = { ok: true; order: PlacedOrder } | ({ ok: false } & OrderRefusal);

/**
 * Places the order through the website (place_order with the server's secret; prices recomputed there). The body is
 * exactly the website's /api/orders body. `idempotencyKey`: one per checkout attempt (the order sheet keeps it), so a
 * retry never orders twice. `phone`: the full form (+9705… / +9725…). The Bearer token only when signed in, so the
 * order is saved to the account (orders.user_id); a guest's stays without one.
 */
export async function placeOrder(input: {
  idempotencyKey: string;
  name: string;
  area: string;
  phone: string;
  items: { variantId: string; qty: number }[];
}): Promise<OrderResult> {
  const answer = await postAs('/api/mobile/orders', input, true);
  if (answer.status === 'no_session') return { ok: false, error: 'sign_in' };
  if (answer.status === 0) return { ok: false, error: 'network' };
  const body = answer.body as Record<string, unknown> | null;
  if ((answer.status === 201 || answer.status === 200) && body && typeof body.code === 'string') {
    return { ok: true, order: body as unknown as PlacedOrder };
  }
  switch (body?.error) {
    case 'unavailable':
      return {
        ok: false,
        error: 'unavailable',
        products: Array.isArray(body.products) ? (body.products as { id: string; name_ar: string | null }[]) : [],
      };
    case 'invalid': {
      const field = body.field;
      return { ok: false, error: 'invalid', field: field === 'name' || field === 'phone' || field === 'items' ? field : undefined };
    }
    case 'rate_limited':
    case 'blocked':
    case 'sign_in':
      return { ok: false, error: body.error };
    default:
      return { ok: false, error: 'failed' };
  }
}

/* ---------- Booking ---------- */

const BOOKING_ERRORS = [
  'sign_in', 'invalid', 'slot_taken', 'outside_window', 'daily_limit', 'rate_limited', 'blocked', 'not_bookable', 'failed',
] as const;
export type BookingError = (typeof BOOKING_ERRORS)[number] | 'network';

/**
 * The booking page's words (src/components/booking/BookingFlow.tsx). `invalid` with a field marks that field
 * instead (the name, or the phone with PHONE_MESSAGES). `contact`: show «تواصل مع الصالون». `reload`: the chosen time
 * is gone, so clear it and ask for the free times again.
 */
export const BOOKING_MESSAGES: Record<BookingError, { text: string; contact?: boolean; reload?: boolean; signIn?: boolean }> = {
  slot_taken: { text: 'هذا الموعد حُجز للتو، اختر وقتاً آخر.', reload: true },
  outside_window: { text: 'هذا الوقت لم يعد متاحاً: الحجز قبل الموعد بساعة على الأقل. اختر وقتاً آخر.', reload: true },
  daily_limit: { text: 'عندك موعد في هذا اليوم. موعد واحد في اليوم لكل حساب، فاختر يوماً آخر.', reload: true },
  rate_limited: { text: 'حجزت مرات كثيرة خلال ساعة. حاول مرة أخرى بعد قليل.' },
  blocked: { text: 'لا يمكن الحجز من حسابك الآن.', contact: true },
  not_bookable: { text: 'هذه الخدمة أو هذا الحلاق لم يعد متاحاً للحجز. حدّث الصفحة واختر من جديد.' },
  sign_in: { text: 'انتهت جلستك. سجّل الدخول من جديد لتثبيت الموعد.', signIn: true },
  invalid: { text: 'في الاختيار شيء غير صحيح. حدّث الصفحة واختر من جديد.' },
  failed: { text: 'تعذّر تثبيت الموعد الآن. حاول مرة أخرى بعد قليل.' },
  network: { text: 'لا يوجد اتصال بالإنترنت. تأكد من الاتصال ثم أكّد الحجز من جديد.' },
};

export type BookingResult =
  | { ok: true; booking: PlacedBooking }
  | { ok: false; error: BookingError; field?: 'name' | 'phone' };

/**
 * Creates the booking, only through the website (create_booking with the server's secret). `idempotencyKey`: one
 * per choice (service, barber, time), kept by the caller, so a retry of the same choice never books twice.
 * `phone`: the full form (+9705… / +9725…).
 */
export async function createBooking(input: {
  idempotencyKey: string;
  serviceId: string;
  /** A second service right after the first, with the same barber (create_booking_pair); null for one. */
  secondServiceId?: string | null;
  barberId: string;
  startsAt: string;
  name: string;
  phone: string;
}): Promise<BookingResult> {
  const answer = await postAs('/api/mobile/bookings', { ...input, secondServiceId: input.secondServiceId ?? null });
  if (answer.status === 'no_session') return { ok: false, error: 'sign_in' };
  if (answer.status === 0) return { ok: false, error: 'network' };
  if (answer.status === 201 || answer.status === 200) return { ok: true, booking: answer.body as PlacedBooking };
  const error = errorOf(answer, BOOKING_ERRORS);
  const field = (answer.body as { field?: unknown } | null)?.field;
  return { ok: false, error, field: field === 'name' || field === 'phone' ? field : undefined };
}

/* ---------- Account deletion ---------- */

const DELETE_ERRORS = ['invalid', 'staff', 'has_debt', 'failed'] as const;
export type DeleteError = (typeof DELETE_ERRORS)[number] | 'sign_in' | 'network';

/** The website has no account deletion yet, so these words are the app's own. `contact`: show «تواصل مع الصالون». */
export const DELETE_MESSAGES: Record<DeleteError, { text: string; contact?: boolean }> = {
  invalid: { text: 'تعذّر حذف الحساب الآن. حاول مرة أخرى بعد قليل.' },
  staff: { text: 'هذا حساب من فريق الصالون، وما بينحذف من التطبيق.', contact: true },
  has_debt: { text: 'على حسابك مبلغ للصالون، فما بنقدر نحذفه هلّق.', contact: true },
  failed: { text: 'تعذّر حذف الحساب الآن. حاول مرة أخرى بعد قليل.' },
  sign_in: { text: 'انتهت جلستك. ادخل من جديد.' },
  network: { text: NETWORK },
};

/**
 * Deletes the signed-in account on the website, then signs out on this phone. `bookingsCancelled`: how many coming
 * bookings were cancelled with it. A `failed` can be asked again: it finishes the deletion.
 */
export async function deleteAccount(): Promise<{ ok: true; bookingsCancelled: number } | { ok: false; error: DeleteError }> {
  const answer = await postAs('/api/mobile/account/delete', { confirm: true });
  if (answer.status === 'no_session') return { ok: false, error: 'sign_in' };
  if (answer.status === 0) return { ok: false, error: 'network' };
  const body = answer.body as { deleted?: unknown; bookings_cancelled?: unknown } | null;
  if (answer.status === 200 && body?.deleted === true) {
    // The account is gone, so its refresh token is too: forget the session on this phone, even offline.
    await signOutLocal();
    return { ok: true, bookingsCancelled: typeof body.bookings_cancelled === 'number' ? body.bookings_cancelled : 0 };
  }
  if (answer.status === 401) return { ok: false, error: 'sign_in' };
  return { ok: false, error: errorOf(answer, DELETE_ERRORS) };
}
