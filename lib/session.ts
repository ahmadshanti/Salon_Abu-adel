import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { SESSION_STORAGE_KEY, supabase } from './supabase';

/** Screens told that the session was forgotten without supabase-js's SIGNED_OUT (see signOutLocal). */
const forgotten = new Set<() => void>();

/**
 * Signs out on this phone only («خروج», and after the account is deleted). supabase-js first tells the server, and
 * keeps the session when that call fails (offline); then the session is forgotten here anyway, so the phone never
 * stays signed in to an account that was signed out or deleted.
 */
export async function signOutLocal() {
  const { error } = await supabase.auth.signOut({ scope: 'local' }).catch((e: unknown) => ({ error: e }));
  if (!error) return;
  await AsyncStorage.multiRemove([SESSION_STORAGE_KEY, `${SESSION_STORAGE_KEY}-user`]).catch(() => undefined);
  forgotten.forEach((tell) => tell());
}

/**
 * The signed-in session, or null when signed out. `loading` until the stored session has been read from
 * AsyncStorage, so a screen doesn't flash «سجّل الدخول» for someone who is signed in.
 */
export function useSession(): { session: Session | null; loading: boolean } {
  const [state, setState] = useState<{ session: Session | null; loading: boolean }>({ session: null, loading: true });

  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(({ data }) => {
      if (live) setState({ session: data.session, loading: false });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (live) setState({ session, loading: false });
    });
    const tell = () => {
      if (live) setState({ session: null, loading: false });
    };
    forgotten.add(tell);
    return () => {
      live = false;
      data.subscription.unsubscribe();
      forgotten.delete(tell);
    };
  }, []);

  return state;
}
