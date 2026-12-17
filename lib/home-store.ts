import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getCatalog, getExtensions, getGallery, getServices, getWeek } from './data';
import { myFirstName, myNextBooking, nextFreeTime } from './home';
import type { Catalog, GalleryItem, MyBooking, SalonService } from './queries';
import type { Extensions, Week } from './salon';
import { supabase } from './supabase';

/*
  الرئيسية's data, ready before the screen shows (design pass D3, the owner's fix for the first open):

  - At launch, while the logo draws, prefetchHome() reads the last home data saved on the phone and fetches it again
    from the network: network and storage only, nothing rendered (app/_layout.tsx starts it).
  - The screen reads the store (useHome): the saved data at once on every launch after the first, then the fresh data
    quietly when it lands. A section with nothing yet shows its skeleton.
  - A failed read keeps what the phone had (a stale price list beats an empty screen); with nothing saved it is null
    and the screen says it couldn't load.

  - The hours are read again each time the app comes back to the front (refreshHours): «مدّد دوام اليوم» is decided the
    same night, while the app may be sitting open in the background.

  Saved: the hours with their extensions, the services, the catalog, the gallery and the greeting's first name (with
  whose it is). Never the
  booking card: a coming booking or a free time is only true now, so it is always read fresh (also at launch).
*/

const KEY = 'adli-home-v1';

export type Hero = { kind: 'booking'; booking: MyBooking } | { kind: 'free'; at: string | null };

/** undefined: not known yet (a skeleton); null: couldn't load and nothing saved. */
export type HomeData = {
  week?: Week | null;
  /** «مدّد دوام اليوم», for «مفتوح الآن». Set together with the week; none when the read failed. */
  extensions?: Extensions;
  services?: SalonService[] | null;
  catalog?: Catalog | null;
  gallery?: GalleryItem[] | null;
  /** The signed-in person's first name; null signed out or without a name. */
  name?: string | null;
  hero?: Hero;
};

type Saved = Pick<HomeData, 'week' | 'extensions' | 'services' | 'catalog' | 'gallery'> & { v: 1; name: string | null; nameOf: string | null };

let state: HomeData = {};
const listeners = new Set<() => void>();

function set(patch: HomeData) {
  state = { ...state, ...patch };
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

export function useHome(): HomeData {
  return useSyncExternalStore(subscribe, () => state);
}

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** The name saved with the home, and whose it is. */
let savedName: { name: string | null; nameOf: string | null } = { name: null, nameOf: null };

/** The saved home, for the fields the network hasn't answered yet. */
async function readSaved(userId: Promise<string | null>) {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Saved;
    if (saved.v !== 1) return;
    const uid = await userId;
    if (savedName.nameOf === null && saved.nameOf === uid) savedName = { name: saved.name, nameOf: saved.nameOf };
    set({
      week: state.week ?? saved.week,
      extensions: state.extensions ?? saved.extensions,
      services: state.services ?? saved.services,
      catalog: state.catalog ?? saved.catalog,
      gallery: state.gallery ?? saved.gallery,
      name: state.name !== undefined ? state.name : saved.nameOf === uid ? saved.name : undefined,
    });
  } catch {
    // Nothing usable saved: the network's answer will do.
  }
}

function save() {
  const { week, extensions, services, catalog, gallery } = state;
  const saved: Saved = { v: 1, week, extensions, services, catalog, gallery, ...savedName };
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => undefined);
}

/** The week and its extensions in one step, so the pill never says «مغلق» for a moment on an extended night. */
async function loadHours() {
  const [week, extensions] = await Promise.all([getWeek(), getExtensions()]);
  set({ week: week ?? state.week ?? null, extensions });
  return week;
}

/** The hours alone, fresh (the app came back to the front); a failed week keeps what is shown. */
async function refreshHours() {
  if (await loadHours()) save();
}

/**
 * The hours, services, catalog and gallery from the network, each shown as soon as it lands (its section fades in);
 * a failed one keeps what is shown. The booking card follows the services. Saved once all have answered.
 */
export async function refreshHome() {
  const keep = <K extends 'services' | 'catalog' | 'gallery'>(key: K) => (value: HomeData[K] | null) => {
    set({ [key]: value ?? state[key] ?? null } as HomeData);
    return value;
  };
  const services = getServices().then(keep('services'));
  const personal = services.then((list) => refreshPersonal(list));
  const answers = await Promise.all([loadHours(), services, getCatalog().then(keep('catalog')), getGallery().then(keep('gallery'))]);
  if (answers.some(Boolean)) save();
  await personal;
}

/** The catalog alone, fresh (المنتجات' pull to refresh); a failed read keeps what is shown. */
export async function refreshCatalog() {
  const catalog = await getCatalog();
  set({ catalog: catalog ?? state.catalog ?? null });
  if (catalog) save();
}

/**
 * The greeting's name and the booking card, fresh: the coming booking when signed in and there is one, else the next
 * free time. Without the services yet, the card waits (it stays a skeleton) rather than say there is no time.
 */
export async function refreshPersonal(services?: SalonService[] | null) {
  const userId = await currentUserId();
  let name: string | null = null;
  let booking: MyBooking | null = null;
  if (userId) [name, booking] = await Promise.all([myFirstName(userId), myNextBooking(userId)]);
  savedName = { name, nameOf: userId };
  if (booking) {
    set({ name, hero: { kind: 'booking', booking } });
  } else {
    const list = services ?? state.services;
    if (list === undefined) set({ name });
    else set({ name, hero: { kind: 'free', at: list ? await nextFreeTime(list) : null } });
  }
  save();
}

let started: Promise<void> | null = null;

/** Once, at launch: the saved home at once, then everything fresh. Safe to call again (it returns the same work). */
export function prefetchHome(): Promise<void> {
  if (!started) {
    void readSaved(currentUserId());
    started = refreshHome().catch(() => undefined);
    AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshHours().catch(() => undefined);
    });
  }
  return started;
}
