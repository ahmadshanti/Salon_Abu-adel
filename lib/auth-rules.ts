/* The website's checks for the sign-up form before anything is sent (src/lib/auth/errors.ts). */

export const MIN_PASSWORD = 8;

/*
  type="email" accepts "name@gmail" (no dot after @). Supabase then tries to send to it, the send fails, and the
  visitor sees a generic error. Check first.
*/
export const EMAIL_INCOMPLETE = 'اكتب البريد كاملاً، مثل name@gmail.com';
export const isCompleteEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email);
