/*
  Where the app talks to. Each value has its fallback in code because .env is not uploaded to EAS builds; an
  EXPO_PUBLIC_ variable overrides it (e.g. a Vercel Preview of the website while testing).
  No React Native import here, so the query modules can be checked from Node.
*/

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://hdkmrozwihaoqiqjlzld.supabase.co';

export const SUPABASE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_-vjxq1Kh1naaCWu_DgIX3A_-6Sk6uk2';

/** The website: the /api/mobile/* endpoints and the product pages («اطلب»). No trailing slash. */
export const SITE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://adlisalon.com').replace(/\/+$/, '');

/**
 * The salon's WhatsApp number, digits only, international, no + (the website's NEXT_PUBLIC_WHATSAPP_NUMBER).
 * Fallback: the temporary number in the website's docs/ROADMAP.md («رقم واتساب الصالون النهائي (المؤقت: …)»).
 */
export const WHATSAPP_NUMBER = (process.env.EXPO_PUBLIC_WHATSAPP_NUMBER ?? '970594369494').replace(/\D/g, '');
