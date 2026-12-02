import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import 'react-native-url-polyfill/auto';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

/*
  The one Supabase client. Signed out it reads as anon (the public catalog, hours, services, free times). After
  /api/mobile/auth/* answers with tokens, lib/api.ts hands them to auth.setSession(), and from then on this client
  holds the session in AsyncStorage and renews it.
*/
/** Where the session is kept: supabase-js's own default for this project, written out so signOutLocal can clear it. */
export const SESSION_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    storageKey: SESSION_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh the session when the app returns from the background so the user
// isn't kicked out after leaving the app for hours/days.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
