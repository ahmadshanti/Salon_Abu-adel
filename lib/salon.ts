/*
  Salon details and the display of opening hours. Ported from the website's src/lib/salon.ts (only what the app
  shows): the hours themselves come from the database (`salon_hours`, read by lib/queries.ts) and are passed in.
  Empty values are simply not rendered.
*/

export const SALON_TIME_ZONE = 'Asia/Hebron';

/** 0 = Sunday … 6 = Saturday, as in Date#getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Opening and closing time, "HH:MM" 24h, salon local time. null = closed all day. */
export type DayHours = { open: string; close: string } | null;

/** The salon's week as `salon_hours` holds it. A weekday with no hours is closed. */
export type Week = Record<Weekday, DayHours>;

/** «مدّد دوام اليوم»: a salon day ("yyyy-mm-dd") → its later close, "HH:MM" (read by lib/queries.ts getExtensions). */
export type Extensions = Record<string, string>;

export const SALON = {
  name: 'صالون عدلي',
  owner: 'أبو عادل',
  /** The city, always shown in «الموقع». */
  city: 'قلقيلية',
  /** The street address (one value, used everywhere). Until it is set, «الموقع» shows the city. */
  address: 'قلقيلية، السوق، آخر دخلة المسمكة، مقابل عاشور هوم' as string | null,
  /** The Google Maps link the owner gives. */
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=32.188603,34.964322' as string | null,
  /** The salon's coordinates (from the owner: 32°11'18.97"N 34°57'51.56"E). */
  geo: { lat: 32.188603, lng: 34.964322 } as { lat: number; lng: number } | null,
  /** The salon's Instagram page (full URL). */
  instagram: 'https://www.instagram.com/adli_for_men/' as string | null,
};

/** The salon's return policy, one line (the product page): an exchange only, at the salon, the box still sealed, at the
 *  customer's cost. */
const RETURN_DAYS = 3;
export const RETURNS = {
  days: RETURN_DAYS,
  text: `الاستبدال خلال ${RETURN_DAYS} أيام في الصالون إذا كانت العلبة مسكّرة، والتكلفة عليك.`,
};

/* ---------- Display ---------- */

export const DAY_NAMES: Record<Weekday, string> = {
  0: 'الأحد',
  1: 'الاثنين',
  2: 'الثلاثاء',
  3: 'الأربعاء',
  4: 'الخميس',
  5: 'الجمعة',
  6: 'السبت',
};

/** The salon's week starts on Saturday. */
const WEEK_ORDER: Weekday[] = [6, 0, 1, 2, 3, 4, 5];

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** "22:00" → "10 مساءً", "12:30" → "12:30 ظهراً", after midnight "00:30" → "12:30 ليلاً", "01:00" → "1 ليلاً". */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h < 4 ? 'ليلاً' : h < 12 ? 'صباحاً' : h < 15 ? 'ظهراً' : 'مساءً';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${period}`;
}

const formatDay = (d: DayHours) => (d ? `${formatTime(d.open)} – ${formatTime(d.close)}` : 'مغلق');

/** Days with the same hours share one row: «السبت، الأحد، … | 12 ظهراً – 10 مساءً». */
export function hoursRows(week: Week): { days: string; hours: string }[] {
  const rows: { days: string[]; hours: string }[] = [];
  for (const day of WEEK_ORDER) {
    const hours = formatDay(week[day]);
    const row = rows.find((r) => r.hours === hours);
    if (row) row.days.push(DAY_NAMES[day]);
    else rows.push({ days: [DAY_NAMES[day]], hours });
  }
  return rows.map((r) => ({ days: r.days.join('، '), hours: r.hours }));
}

/* ---------- Open now ---------- */

const localParts = new Intl.DateTimeFormat('en-US', {
  timeZone: SALON_TIME_ZONE,
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const WEEKDAY_INDEX: Record<string, Weekday> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Weekday, calendar date ("yyyy-mm-dd") and minutes since midnight in the salon's time zone, whatever the phone's
 *  clock says. */
function salonClock(at: Date): { day: Weekday; date: string; minutes: number } {
  const parts = Object.fromEntries(localParts.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    day: WEEKDAY_INDEX[parts.weekday],
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
  };
}

/** "2026-12-01" → "2026-11-30" (plain calendar arithmetic, no time zone involved). */
const dayBefore = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export type OpenStatus = { open: true; label: string } | { open: false; label: string };

/**
 * Where a day's close falls, in minutes after its own midnight: a close at or before 03:00 is the next day
 * (salon_hours_order): "01:00" → 1500, "00:00" → 1440.
 */
const closeMinutes = (d: { open: string; close: string }) =>
  d.close <= '03:00' ? 24 * 60 + toMinutes(d.close) : toMinutes(d.close);

/** A day's hours with its extension: the later close of the two (an extension is never earlier, but check anyway). */
function withExtension(hours: DayHours, extended: string | undefined): DayHours {
  if (!hours || !extended) return hours;
  const longer = { open: hours.open, close: extended };
  return closeMinutes(longer) > closeMinutes(hours) ? longer : hours;
}

/**
 * «مفتوح الآن، يغلق 10 مساءً» / «مغلق الآن، يفتح اليوم 12 ظهراً» / «… يفتح السبت 12 ظهراً».
 * `extensions` («مدّد دوام اليوم») move a salon day's close later: on such a night it says «مفتوح الآن، يغلق 1 ليلاً»
 * until then. The salon day is the calendar day its hours start on, so today's hours take today's date and the
 * hours after midnight take yesterday's.
 */
export function openStatus(at: Date, week: Week, extensions: Extensions = {}): OpenStatus {
  const { day, date, minutes } = salonClock(at);
  const today = withExtension(week[day], extensions[date]);
  // Still yesterday's evening: a close after midnight (01:30) runs into today's first hours.
  const yesterday = withExtension(week[((day + 6) % 7) as Weekday], extensions[dayBefore(date)]);
  if (yesterday && minutes + 24 * 60 < closeMinutes(yesterday)) {
    return { open: true, label: `مفتوح الآن، يغلق ${formatTime(yesterday.close)}` };
  }

  if (today && minutes >= toMinutes(today.open) && minutes < closeMinutes(today)) {
    return { open: true, label: `مفتوح الآن، يغلق ${formatTime(today.close)}` };
  }
  if (today && minutes < toMinutes(today.open)) {
    return { open: false, label: `مغلق الآن، يفتح اليوم ${formatTime(today.open)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const next = ((day + i) % 7) as Weekday;
    const hours = week[next];
    if (hours) {
      const when = i === 1 ? 'غداً' : DAY_NAMES[next];
      return { open: false, label: `مغلق الآن، يفتح ${when} ${formatTime(hours.open)}` };
    }
  }
  return { open: false, label: 'مغلق الآن' };
}
