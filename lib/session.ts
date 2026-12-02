import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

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
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}
