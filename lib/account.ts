import { createClient } from '@supabase/supabase-js';
import { MIN_PASSWORD } from './auth-rules';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { supabase } from './supabase';

/*
  «حسابي»'s own actions, as the website does them (src/app/(site)/auth/actions.ts: changePassword, signOut;
  src/lib/auth/internal-email.ts).
*/

/** Accounts made without an email get an internal one at this domain; the customer never sees it. */
const INTERNAL_EMAIL_DOMAIN = 'users.adlisalon.com';

/** A person-facing email: null for an internal one. */
export function shownEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  return at >= 0 && email.slice(at + 1).trim().toLowerCase() === INTERNAL_EMAIL_DOMAIN ? null : email;
}

export const PASSWORD_DONE = 'حُفظت كلمة المرور الجديدة.';

/** The form's own checks before anything is sent (ChangePasswordForm), or null. */
export function passwordProblem(current: string, password: string, confirm: string): string | null {
  if (!current) return 'اكتب كلمة المرور الحالية.';
  if (password.length < MIN_PASSWORD) return `كلمة المرور الجديدة قصيرة. اكتب ${MIN_PASSWORD} أحرف على الأقل.`;
  if (password !== confirm) return 'كلمتا المرور الجديدتان غير متطابقتين. اكتبهما من جديد.';
  return null;
}

type AuthErrorLike = { code?: string; status?: number; name?: string } | null;

/** The website's authMessage(), for the codes a password change can meet. */
function passwordMessage(error: AuthErrorLike): string {
  if (!error?.status) return 'تعذّر الاتصال. تأكد من اتصالك بالإنترنت ثم حاول من جديد.';
  switch (error.code) {
    case 'weak_password':
      return 'كلمة المرور ضعيفة. اكتب 8 أحرف على الأقل، واخلط حروفاً وأرقاماً.';
    case 'same_password':
      return 'هذه كلمة المرور الحالية نفسها. اكتب كلمة مرور جديدة.';
    case 'over_request_rate_limit':
      return 'طلبات كثيرة في وقت قصير. انتظر دقيقة ثم حاول من جديد.';
    case 'session_not_found':
    case 'session_expired':
      return 'انتهت جلستك. ادخل من جديد.';
  }
  if (error.status === 429) return 'طلبات كثيرة في وقت قصير. انتظر دقيقة ثم حاول من جديد.';
  return 'حدث خطأ غير متوقع. تأكد من اتصالك بالإنترنت ثم حاول من جديد.';
}

/**
 * «غيّر كلمة المرور»: the current one is checked with a separate client that keeps nothing (its session is ended at
 * once), then the new one is set on the app's own session. null when saved, else the sentence to show.
 */
export async function changePassword(current: string, password: string): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const email = data.session?.user.email;
  if (!email) return 'انتهت جلستك. ادخل من جديد.';

  const check = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'adli-password-check' },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email, password: current });
  if (wrong) return wrong.code === 'invalid_credentials' ? 'كلمة المرور الحالية غير صحيحة.' : passwordMessage(wrong);
  await check.auth.signOut({ scope: 'local' }).catch(() => undefined);

  const { error } = await supabase.auth.updateUser({ password });
  return error ? passwordMessage(error) : null;
}

/** «خروج»: ends this device's session only. */
export async function signOutHere() {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}
