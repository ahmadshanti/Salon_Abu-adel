/* Ported unchanged from the website (src/lib/bookings.ts); only the import paths differ. */

import { SALON_TIME_ZONE, formatTime } from "./salon";
import { formatDayMonth, formatWeekday } from "./dates";

/* Bookings: what create_booking() returns, and how dates and times read in the salon's time zone. */

export type BookingStatus = "pending" | "confirmed" | "completed" | "no_show" | "cancelled" | "rejected";

/** create_booking() → POST /api/bookings. */
export type PlacedBooking = {
  code: string;
  status: "pending" | "confirmed";
  starts_at: string;
  ends_at: string;
  barber_name_ar: string;
  service_name_ar: string;
  price_ils: number;
  /** Two services (create_booking_pair): both bookings in order; the fields above are the first's. */
  parts?: PlacedBooking[];
};

/** One day of booking_availability(). `day` is the salon date "YYYY-MM-DD"; slots are ISO start times. */
export type AvailabilityDay = { day: string; closed: boolean; mine: boolean; slots: string[] };

/**
 * One day of booking_reschedule_options() / admin_booking_reschedule_options(): the free grid starts for moving a
 * booking (the booking itself ignored, its own start with its own barber left out). `barber_id`: whose times these are.
 */
export type RescheduleDay = { barber_id: string; day: string; closed: boolean; slots: string[] };

/** The customer cancels online until this many minutes before the start (private.booking_rule('cancel_min')). */
export const CANCEL_UNTIL_MIN = 120;

/** The customer moves a booking at most this many times (bookings.reschedule_count; the salon's moves don't count). */
export const RESCHEDULE_MAX = 2;

/** PostgREST sends a tstzrange as text: ["2026-10-10 10:00:00+00","2026-10-10 10:30:00+00"). → the start, ISO. */
export function rangeStart(during: string): string {
  const m = /^[[(]"?([^",]+)"?,/.exec(during);
  if (!m) return during;
  return m[1].replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
}

export const BOOKING_STATUS: Record<BookingStatus, string> = {
  pending: "بانتظار تأكيد الصالون",
  confirmed: "مؤكد",
  completed: "حضرت",
  no_show: "لم تحضر",
  cancelled: "ملغى",
  rejected: "لم يُؤكَّد",
};

const hhmmFmt = new Intl.DateTimeFormat("en-GB", { timeZone: SALON_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: SALON_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** «1:30 ظهراً», «7 مساءً»: the same words as the opening hours. */
export const formatSlot = (iso: string) => formatTime(hhmmFmt.format(new Date(iso)));

/** «الأحد 12 أكتوبر» */
export const formatDay = (iso: string) => formatDayMonth(iso, { weekday: true });

/** The calendar date of an instant in the salon's zone, "YYYY-MM-DD". For the salon day (03:00 → 03:00) use salonDay. */
export const salonDate = (at: Date) => ymdFmt.format(at);

/**
 * The salon day runs 03:00 → 03:00 (20261201000000_booking_late_and_pairs.sql, private.salon_day_of): a booking at
 * 00:30 belongs to the day it opened on. In minutes after midnight.
 */
export const SALON_DAY_START_MIN = 180;

/** The salon day of an instant, "YYYY-MM-DD": before 03:00 it is still the day before. */
export const salonDay = (at: Date) => salonDate(new Date(at.getTime() - SALON_DAY_START_MIN * 60_000));

/** A time "HH:MM" typed for a salon day is on the next calendar date when it is before 03:00 ("00:30", "02:00"). */
export const isAfterMidnight = (hhmm: string) => hhmm < "03:00";

/** A salon date "YYYY-MM-DD" at noon UTC, which is the same calendar day in Asia/Hebron: safe for weekday and day names. */
const noonOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`);

/** A salon date "YYYY-MM-DD" in words: «الثلاثاء 14 أكتوبر». */
export const dayInWords = (ymd: string) =>
  `${formatWeekday(noonOf(ymd), { timeZone: "UTC" })} ${formatDayMonth(noonOf(ymd), { timeZone: "UTC" })}`;

/**
 * Day chip label: «اليوم» / «بكرا» / «الثلاثاء», with the date under it («14 أكتوبر»). `by`: the customer reads the
 * calendar (at 00:30 on Wednesday, Wednesday is «اليوم»); the staff read the salon day (at 00:30 the night's work is
 * still Tuesday's, «اليوم»), see salonDay.
 */
export function dayChip(ymd: string, now: Date, by: "calendar" | "salon" = "calendar"): { name: string; date: string } {
  const today = by === "salon" ? salonDay(now) : salonDate(now);
  const tomorrow = salonDate(new Date(noonOf(today).getTime() + 86_400_000));
  const d = noonOf(ymd);
  const date = formatDayMonth(d, { timeZone: "UTC" });
  const name =
    ymd === today ? "اليوم" : ymd === tomorrow ? "بكرا" : formatWeekday(d, { timeZone: "UTC" });
  return { name, date };
}

/** «الأحد 12 أكتوبر، 1:30 ظهراً» */
export const formatWhen = (iso: string) => `${formatDay(iso)}، ${formatSlot(iso)}`;

/** Can the customer still cancel this online? (The database checks again.) */
export const canCancelOnline = (startsAt: string, now = new Date()) =>
  new Date(startsAt).getTime() - now.getTime() >= CANCEL_UNTIL_MIN * 60_000;

/** Minutes since midnight in salon time: "2026-10-12T14:30:00+00:00" → 1050 (17:30 in Hebron). */
export function salonMinutes(iso: string) {
  const [h, m] = hhmmFmt.format(new Date(iso)).split(":").map(Number);
  return h * 60 + m;
}

/**
 * Minutes from the start (midnight) of the salon day `day` to an instant: 00:30 after a day's opening is 1470, so a
 * timeline of that day runs past 24:00 instead of wrapping to its top.
 */
export function dayMinutes(iso: string, day: string) {
  const date = salonDate(new Date(iso));
  const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000);
  return days * 24 * 60 + salonMinutes(iso);
}

/** 1050 → "17:30"; past midnight wraps: 1470 → "00:30". */
export const minutesToHHMM = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** "YYYY-MM-DD" ± days, as a salon date. */
export function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
