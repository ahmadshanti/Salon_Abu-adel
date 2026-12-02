import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { showToast } from '../components/ui/Toast';
import { supabase } from './supabase';

/*
  «المفضلة» in the app: the hearts on the cards and the product page. The list is the account's, in the website's
  table (wishlist_items, 20261106000000_wishlist.sql): RLS with no policy, every read and write through its functions
  as the signed-in customer: my_wishlist_ids() (newest first) and wishlist_set(product, on) (idempotent; 'ok' |
  'limit' at 200 | 'not_found' for a product no longer shown). The same rules and words as the website's store.

  Signed out, a heart asks to sign in (the sign-in sheet) and remembers the product; once signed in, it is saved.
  The website keeps a guest's list on the device; the app asks to sign in instead (the owner's choice for D4).
  Each tap shows at once and is put back if the database refuses it.
*/

type State = {
  /** null: signed out. */
  userId: string | null;
  /** Newest first. */
  ids: readonly string[];
};

let state: State = { userId: null, ids: [] };
const listeners = new Set<() => void>();
const pending = new Set<string>();
/** The heart tapped while signed out, saved once signed in (if the sign-in comes within a few minutes). */
let waiting: { id: string; at: number } | null = null;
const WAIT_MS = 10 * 60 * 1000;
let started = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const NOTICE = {
  limit: 'المفضلة فيها 200 منتج، وهاد الحد. شيل منتج عشان تضيف غيره.',
  not_found: 'هالمنتج ما عاد معروض، فما بينحفظ.',
  sign_in: 'انتهت جلستك. سجّل الدخول وجرّب مرة ثانية.',
  failed: 'ما قدرنا نحفظ هسا. جرّب كمان شوي.',
} as const;

type Result = 'ok' | keyof typeof NOTICE;

async function setItem(productId: string, on: boolean): Promise<Result> {
  const { data, error } = await supabase.rpc('wishlist_set', { p_product_id: productId, p_on: on });
  if (error) return error.code === '42501' ? 'sign_in' : 'failed';
  return data === 'ok' || data === 'limit' || data === 'not_found' ? data : 'failed';
}

async function loadIds(userId: string) {
  const { data, error } = await supabase.rpc('my_wishlist_ids');
  if (state.userId !== userId) return;
  // A failed read keeps what is shown; the next sign-in or launch tries again.
  if (!error) set({ ids: ((data as string[] | null) ?? []).filter((id) => !pending.has(id) || state.ids.includes(id)) });
}

async function onUser(userId: string | null) {
  if (userId === state.userId) return;
  set({ userId, ids: [] });
  if (!userId) return;
  const want = waiting && Date.now() - waiting.at < WAIT_MS ? waiting.id : null;
  waiting = null;
  await loadIds(userId);
  if (want && state.userId === userId) {
    // The heart tapped before signing in: saved now, and said (the sheet has just closed over it).
    if (state.ids.includes(want) || (await toggleWishlist(want, true))) showToast('انحفظ بالمفضلة');
  }
}

/** Once, at launch (app/_layout.tsx): follows the session. */
export function startWishlist() {
  if (started) return;
  started = true;
  supabase.auth.getSession().then(({ data }) => onUser(data.session?.user.id ?? null));
  supabase.auth.onAuthStateChange((_event, session) => {
    // Not inside the callback itself: supabase-js holds a lock while it runs.
    setTimeout(() => onUser(session?.user.id ?? null), 0);
  });
}

/**
 * Save or remove; true once the database has it. Signed out: the sign-in sheet, and the product is saved once
 * signed in.
 */
export async function toggleWishlist(productId: string, on: boolean): Promise<boolean> {
  if (!state.userId) {
    if (!on) return false;
    waiting = { id: productId, at: Date.now() };
    router.push('/sign-in');
    return false;
  }
  if (pending.has(productId) || on === state.ids.includes(productId)) return false;
  pending.add(productId);
  set({ ids: on ? [productId, ...state.ids] : state.ids.filter((id) => id !== productId) });
  const result = await setItem(productId, on);
  pending.delete(productId);
  if (result === 'ok') return true;
  // Put it back as it was.
  set({ ids: on ? state.ids.filter((id) => id !== productId) : state.ids.includes(productId) ? state.ids : [productId, ...state.ids] });
  showToast(NOTICE[result], 'error');
  return false;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether this product is saved (false signed out). */
export function useSaved(productId: string): boolean {
  return useSyncExternalStore(subscribe, () => state.ids.includes(productId));
}
