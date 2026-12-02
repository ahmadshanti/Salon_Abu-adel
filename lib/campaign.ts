/*
  A campaign's window and its countdown, ported from the website (src/lib/campaign-price.ts). The app reads prices
  live, so it needs no price guard: only the countdown, and the row leaving at the end.
*/

type Window = { starts_at: string; ends_at: string };

/** starts_at ≤ now < ends_at (half-open, as in the database). */
export const inWindow = (w: Window, now: number) => Date.parse(w.starts_at) <= now && now < Date.parse(w.ends_at);

/** «3 أيام 05:12:09», «يومين 05:12:09», «05:12:09»: what is left until `until`, western digits, never negative. */
export function countdown(until: number, now: number): string {
  const left = Math.max(0, Math.floor((until - now) / 1000));
  const d = Math.floor(left / 86400);
  const two = (n: number) => String(n).padStart(2, '0');
  const clock = `${two(Math.floor((left % 86400) / 3600))}:${two(Math.floor((left % 3600) / 60))}:${two(left % 60)}`;
  // «يوم»، «يومين»، «3 أيام» … «10 أيام»، «11 يوم»: the spoken forms.
  const days = d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? `${d} أيام` : `${d} يوم`;
  return d > 0 ? `${days} ${clock}` : clock;
}

/** «بتبلّش بعد …» before the start, «بتخلص بعد …» inside, «خلصت» after (the website's CampaignCountdown). */
export function countdownLine(w: Window, now: number): string {
  const starts = Date.parse(w.starts_at);
  const ends = Date.parse(w.ends_at);
  if (now < starts) return `بتبلّش بعد ${countdown(starts, now)}`;
  if (now < ends) return `بتخلص بعد ${countdown(ends, now)}`;
  return 'خلصت';
}
