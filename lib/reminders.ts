import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { formatSlot, type PlacedBooking } from './bookings';
import { getMyBookings } from './data';
import type { MyBooking } from './queries';
import { supabase } from './supabase';

/*
  «موعدك بعد نص ساعة»: a local notification 30 minutes before each coming booking (design pass, step 4). Nothing on
  the server: the phone schedules them itself.

  - Permission is never asked at launch. The first successful booking's success screen asks in words («بدك نذكّرك قبل
    موعدك بنص ساعة؟»); «ذكّرني» then shows iOS's prompt, «لا شكراً» is remembered and never asked again. حسابي has a
    switch, «التذكير بالمواعيد»; when iOS has the permission off, that row explains and opens Settings.
  - Kept right by reconciling with the account's coming bookings (pending or confirmed, not started; made in the app
    or on the website): at every launch, at every «مواعيدي» load, when the switch is turned on, and after a booking.
    Missing ones are added, moved ones moved (the identifier is the booking's code, the time and words are compared),
    cancelled ones cancelled. Signing out (and deleting the account, which signs out) cancels them all.
  - None when the booking is under 30 minutes away. Two services in one booking: one reminder, for the first part.
  - The words use the website's formatters in salon time (lib/bookings.ts → dates.ts / salon.ts), never the phone's
    locale: «موعدك الساعة 7:00 مساءً عند أبو عادل · حلاقة كاملة». A tap opens حسابي, where «مواعيدي» is.
  - The web build has no local notifications: everything here is a no-op there.
*/

const KEY = 'adli-reminders';
const PREFIX = 'booking-';
const BEFORE_MS = 30 * 60_000;
export const REMINDER_KIND = 'booking-reminder';

export const supported = Platform.OS !== 'web';

/** null: never asked; 'on' / 'off': the person's answer (the card or the switch). */
type Choice = 'on' | 'off' | null;
type Permission = 'granted' | 'denied' | 'undetermined';
type State = { choice: Choice; permission: Permission; loaded: boolean };

let state: State = { choice: null, permission: 'undetermined', loaded: false };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The answer and iOS's permission, for the success card and حسابي's switch. */
export function useReminders(): State {
  return useSyncExternalStore(subscribe, () => state);
}

/** Reminders are wanted and allowed. */
const active = () => supported && state.choice === 'on' && state.permission === 'granted';

function permissionOf(p: Notifications.NotificationPermissionsStatus): Permission {
  if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

async function readPermission() {
  try {
    set({ permission: permissionOf(await Notifications.getPermissionsAsync()) });
  } catch {
    // Unknown: left as it was.
  }
}

async function saveChoice(choice: Choice) {
  set({ choice });
  await AsyncStorage.setItem(KEY, JSON.stringify({ v: 1, choice })).catch(() => undefined);
}

/* ---------- What to schedule ---------- */

type Wanted = { id: string; fireAt: number; title: string; body: string; sig: string };

const TITLE = 'موعدك بعد نص ساعة';
const bodyOf = (startsAt: string, barber: string | null, service: string) =>
  `موعدك الساعة ${formatSlot(startsAt)}${barber ? ` عند ${barber}` : ''} · ${service}`;

function wantedOf(code: string, startsAt: string, barber: string | null, service: string, now: number): Wanted | null {
  const fireAt = new Date(startsAt).getTime() - BEFORE_MS;
  if (!(fireAt > now)) return null; // under 30 minutes away (or already started)
  const body = bodyOf(startsAt, barber, service);
  return { id: PREFIX + code, fireAt, title: TITLE, body, sig: `${fireAt}|${body}` };
}

/** The account's coming bookings → one reminder each; a pair's second part rides with the first. */
function fromBookings(rows: MyBooking[], now: number): Wanted[] {
  const coming = rows.filter((r) => (r.status === 'pending' || r.status === 'confirmed') && new Date(r.starts_at).getTime() > now);
  return coming
    .filter((r) => !(r.booking_group_pos === 2 && coming.some((x) => x.booking_group_id === r.booking_group_id && x.booking_group_pos === 1)))
    .map((r) => wantedOf(r.code, r.starts_at, r.barber_name_ar, r.service_name_ar, now))
    .filter((w): w is Wanted => w !== null);
}

async function schedule(w: Wanted) {
  await Notifications.scheduleNotificationAsync({
    identifier: w.id,
    content: { title: w.title, body: w.body, sound: true, data: { kind: REMINDER_KIND, sig: w.sig } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: w.fireAt },
  });
}

async function ours() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.filter((n) => n.identifier.startsWith(PREFIX));
}

/** Makes the phone's reminders exactly `wanted`: adds, moves, cancels. */
async function apply(wanted: Wanted[]) {
  const scheduled = await ours();
  const want = new Map(wanted.map((w) => [w.id, w]));
  for (const n of scheduled) {
    const w = want.get(n.identifier);
    if (w && n.content.data?.sig === w.sig) want.delete(n.identifier); // already right
    else await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  for (const w of want.values()) await schedule(w);
}

let queue: Promise<unknown> = Promise.resolve();
/** One change at a time (a launch reconcile and a مواعيدي load can overlap). */
function serial(job: () => Promise<void>) {
  queue = queue.then(job, job).catch(() => undefined);
  return queue;
}

/* ---------- The hooks the screens call ---------- */

/** «مواعيدي» loaded: the reminders follow these rows (the whole account's coming bookings). */
export function reconcileReminders(rows: MyBooking[]) {
  if (!active()) return;
  return serial(() => apply(fromBookings(rows, Date.now())));
}

/** Loads the signed-in account's bookings and reconciles (launch, the switch, after a booking). */
async function syncFromAccount() {
  if (!active()) return;
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  const rows = await getMyBookings(userId);
  if (rows) await serial(() => apply(fromBookings(rows, Date.now())));
}

/** All of them off («خروج», a deleted account, the switch turned off). */
export function cancelAllReminders() {
  if (!supported) return;
  return serial(async () => {
    for (const n of await ours()) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  });
}

/**
 * A booking was just made in the app. Scheduled at once when reminders are on (then the account is reconciled, which
 * also catches a second part or anything made on the website). Returns whether this booking has a reminder.
 */
export async function remindForBooking(b: PlacedBooking): Promise<boolean> {
  if (!active()) return false;
  const first = b.parts?.[0] ?? b;
  const w = wantedOf(first.code, first.starts_at, first.barber_name_ar, first.service_name_ar, Date.now());
  if (!w) return false;
  await serial(() => schedule(w));
  void syncFromAccount();
  return true;
}

/** Whether this booking is far enough away for a reminder (the success card says nothing otherwise). */
export function canRemind(b: PlacedBooking) {
  const first = b.parts?.[0] ?? b;
  return new Date(first.starts_at).getTime() - BEFORE_MS > Date.now();
}

/**
 * «ذكّرني» on the success card, or the switch turned on: iOS's prompt if it was never answered, then on. Returns the
 * permission (denied: the caller explains and offers Settings).
 */
export async function turnRemindersOn(): Promise<Permission> {
  if (!supported) return 'denied';
  let permission = state.permission;
  try {
    const now = await Notifications.getPermissionsAsync();
    permission = permissionOf(now);
    if (permission === 'undetermined') {
      permission = permissionOf(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }));
    }
  } catch {
    permission = 'denied';
  }
  set({ permission });
  // They said yes: kept even when iOS says no, so turning it on in Settings is enough (AppState below).
  await saveChoice('on');
  if (permission === 'granted') await syncFromAccount();
  return permission;
}

/** «لا شكراً» on the card, or the switch turned off: remembered, never asked again. */
export async function turnRemindersOff() {
  await saveChoice('off');
  await cancelAllReminders();
}

/* ---------- Start ---------- */

let started = false;

/** Once, at launch (app/_layout.tsx): reads the answer and the permission (never asks), then follows the session. */
export function startReminders() {
  if (started || !supported) return;
  started = true;

  // Shown also while the app is open (a banner, in the list, with its sound).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });

  AsyncStorage.getItem(KEY)
    .catch(() => null)
    .then(async (raw) => {
      try {
        const saved = JSON.parse(raw ?? 'null');
        if (saved?.v === 1 && (saved.choice === 'on' || saved.choice === 'off')) state = { ...state, choice: saved.choice };
      } catch {
        // Corrupt: never asked.
      }
      await readPermission();
      set({ loaded: true });
      await syncFromAccount();
      supabase.auth.onAuthStateChange((event, session) => {
        // Not inside the callback itself: supabase-js holds a lock while it runs.
        setTimeout(() => {
          if (!session) void cancelAllReminders();
          else if (event === 'SIGNED_IN') void syncFromAccount();
        }, 0);
      });
    });

  // Back from Settings (the permission may have changed there).
  AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    const before = state.permission;
    void readPermission().then(() => {
      if (before !== 'granted' && state.permission === 'granted') void syncFromAccount();
      if (state.permission !== 'granted') void cancelAllReminders();
    });
  });
}
