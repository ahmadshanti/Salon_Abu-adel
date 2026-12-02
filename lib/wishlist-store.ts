import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { showToast } from '../components/ui/Toast';
import { supabase } from './supabase';

/*
  «المفضلة», the website's wishlist store (src/components/wishlist/wishlist-store.ts + WishlistSync) for the phone:

  - Until the session is known, and signed out: the list lives on this phone (AsyncStorage, newest first, the same key
    and shape as the website's localStorage). The same 200 limit as an account. The first heart says once that it is
    saved on this phone and that signing in keeps it on every device.
  - Signed in: once per sign-in (and once per launch), the phone's list is merged into the account (wishlist_merge:
    duplicates and products no longer shown are skipped, the 200 limit holds), the phone's copy is cleared, and the
    account's ids come back (my_wishlist_ids). After that every tap is wishlist_set, shown at once and put back if the
    database refuses it.
  The table, its RLS and the functions are the website's (20261106000000_wishlist.sql); the words are the website's.
*/

export const WISHLIST_MAX = 200;
const KEY = 'adli-wishlist';
const HINT_KEY = 'adli-wishlist-hint';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Mode = 'unknown' | 'guest' | 'account';

type State = {
  mode: Mode;
  /** Newest first. */
  ids: readonly string[];
  /** The account's list has arrived (always true for a guest). */
  synced: boolean;
};

let state: State = { mode: 'unknown', ids: [], synced: false };
let accountUser: string | null = null;
/** The phone's list, read once at start; kept in step with every guest change. */
let local: string[] = [];
const pending = new Set<string>();
/** Hearts tapped while the account's list was on its way: their state here wins over the (older) answer. */
const touched = new Set<string>();
const listeners = new Set<() => void>();
let started = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function parseLocal(raw: string | null): string[] {
  try {
    const data = JSON.parse(raw ?? 'null');
    if (data?.v === 1 && Array.isArray(data.ids)) {
      return [...new Set<string>(data.ids.filter((x: unknown): x is string => typeof x === 'string' && UUID.test(x)))].slice(0, WISHLIST_MAX);
    }
  } catch {
    // Corrupt: an empty list.
  }
  return [];
}

function writeLocal(ids: string[]) {
  local = ids;
  (ids.length ? AsyncStorage.setItem(KEY, JSON.stringify({ v: 1, ids })) : AsyncStorage.removeItem(KEY)).catch(() => undefined);
}

async function firstHint(): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(HINT_KEY)) return false;
    await AsyncStorage.setItem(HINT_KEY, '1');
  } catch {
    // Storage failed: show it, it can't be remembered anyway.
  }
  return true;
}

const NOTICE = {
  limit: 'المفضلة فيها 200 منتج، وهاد الحد. شيل منتج عشان تضيف غيره.',
  merge_limit: 'المفضلة بحسابك وصلت 200 منتج، فما انضاف كل اللي حفظته على هالجهاز.',
  not_found: 'هالمنتج ما عاد معروض، فما بينحفظ.',
  sign_in: 'انتهت جلستك. سجّل الدخول وجرّب مرة ثانية.',
  failed: 'ما قدرنا نحفظ هسا. جرّب كمان شوي.',
} as const;

type Result = 'ok' | 'limit' | 'not_found' | 'sign_in' | 'failed';

async function setItem(productId: string, on: boolean): Promise<Result> {
  const { data, error } = await supabase.rpc('wishlist_set', { p_product_id: productId, p_on: on });
  if (error) return error.code === '42501' ? 'sign_in' : 'failed';
  return data === 'ok' || data === 'limit' || data === 'not_found' ? data : 'failed';
}

/** Signed out (or signed out again): the phone's list. */
function startGuest() {
  accountUser = null;
  touched.clear();
  set({ mode: 'guest', ids: local, synced: true });
}

/** Signed in: merge the phone's list once, then the account's list (the website's syncWishlist). */
async function startAccount(userId: string) {
  if (accountUser === userId) return;
  accountUser = userId;
  touched.clear();
  set({ mode: 'account', synced: false });

  const mine = local;
  let merged: { result: string; added: number } | null = null;
  if (mine.length) {
    const { data, error } = await supabase.rpc('wishlist_merge', { p_product_ids: mine });
    if (accountUser !== userId) return;
    if (error) {
      // Nothing was merged: the phone keeps its list, and the hearts show it until the next launch.
      set({ synced: true, ids: mine });
      showToast(NOTICE.failed, 'error');
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as { result: string; added: number } | undefined;
    merged = { result: row?.result === 'limit' ? 'limit' : 'ok', added: row?.added ?? 0 };
    writeLocal([]); // merged (or as much as fits): the account holds it now
  }

  const { data, error } = await supabase.rpc('my_wishlist_ids');
  if (accountUser !== userId) return;
  const account = error ? [...mine] : ((data as string[] | null) ?? []);
  const ids = account.filter((id) => !touched.has(id) || state.ids.includes(id));
  for (const id of touched) if (state.ids.includes(id) && !ids.includes(id)) ids.unshift(id);
  touched.clear();
  set({ ids, synced: true });
  if (merged?.result === 'limit') showToast(NOTICE.merge_limit, 'info');
}

/** Once, at launch (app/_layout.tsx): reads the phone's list, then follows the session. */
export function startWishlist() {
  if (started) return;
  started = true;
  const follow = (userId: string | null) => {
    if (userId) void startAccount(userId);
    else if (state.mode !== 'guest') startGuest();
  };
  AsyncStorage.getItem(KEY)
    .catch(() => null)
    .then((raw) => {
      local = parseLocal(raw);
      if (state.mode !== 'account') set({ ids: local });
      return supabase.auth.getSession();
    })
    .then(({ data }) => {
      follow(data.session?.user.id ?? null);
      supabase.auth.onAuthStateChange((_event, session) => {
        // Not inside the callback itself: supabase-js holds a lock while it runs.
        setTimeout(() => follow(session?.user.id ?? null), 0);
      });
    });
}

/** Save or remove, shown at once. For an account the database answers, and a refusal puts the heart back. */
export async function toggleWishlist(productId: string, on: boolean) {
  if (pending.has(productId)) return;

  if (state.mode !== 'account') {
    if (on === local.includes(productId)) return;
    if (on && local.length >= WISHLIST_MAX) {
      showToast(NOTICE.limit, 'info');
      return;
    }
    const next = on ? [productId, ...local] : local.filter((id) => id !== productId);
    writeLocal(next);
    set({ ids: next });
    if (on && (await firstHint())) showToast('انحفظ بالمفضلة على هالجهاز. سجّل دخول عشان تحفظها على كل أجهزتك.', 'info');
    return;
  }

  if (on === state.ids.includes(productId)) return;
  if (!state.synced) touched.add(productId);
  pending.add(productId);
  set({ ids: on ? [productId, ...state.ids] : state.ids.filter((id) => id !== productId) });
  const result = await setItem(productId, on);
  pending.delete(productId);
  if (result === 'ok') return;
  // Put it back as it was.
  set({ ids: on ? state.ids.filter((id) => id !== productId) : state.ids.includes(productId) ? state.ids : [productId, ...state.ids] });
  showToast(NOTICE[result], 'error');
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether this product is saved. */
export function useSaved(productId: string): boolean {
  return useSyncExternalStore(subscribe, () => state.ids.includes(productId));
}

/** The saved ids, newest first, and whether they are the account's (for «المفضلة» in حسابي). */
export function useWishlist(): State {
  return useSyncExternalStore(subscribe, () => state);
}
