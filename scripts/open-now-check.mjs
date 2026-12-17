// «مفتوح الآن» (lib/salon.ts openStatus), the same cases as the website's: the fixed week, closes after midnight, and «مدّد دوام اليوم».
// Run: npm run check:open-now
import { openStatus } from "../lib/salon.ts";

let fail = 0;
const eq = (label, got, want) => {
  const good = got === want;
  if (!good) fail++;
  console.log(`${good ? "ok  " : "FAIL"} ${label} → ${got}${good ? "" : ` (want ${want})`}`);
};

// Salon time (Asia/Hebron, +02:00 in December). 2026-12-14 is a Monday.
const at = (local) => new Date(`${local}+02:00`);
const label = (local, week, ext) => openStatus(at(local), week, ext).label;

const H = { open: "12:00", close: "22:00" };
// Every day 12:00–22:00, Friday closed.
const week = { 0: H, 1: H, 2: H, 3: H, 4: H, 5: null, 6: H };
// Every day 12:00–01:00 (after midnight).
const late = { 0: { open: "12:00", close: "01:00" }, 1: { open: "12:00", close: "01:00" }, 2: H, 3: H, 4: H, 5: null, 6: H };

// 1) The fixed week, unchanged without extensions.
eq("open, no extensions", label("2026-12-14T15:00:00", week), "مفتوح الآن، يغلق 10 مساءً");
eq("before opening", label("2026-12-14T10:00:00", week), "مغلق الآن، يفتح اليوم 12 ظهراً");
eq("after closing", label("2026-12-14T22:30:00", week), "مغلق الآن، يفتح غداً 12 ظهراً");
eq("thursday night, friday closed", label("2026-12-17T23:00:00", week), "مغلق الآن، يفتح السبت 12 ظهراً");
eq("a fixed close after midnight, still open at 00:30", label("2026-12-15T00:30:00", late), "مفتوح الآن، يغلق 1 ليلاً");
eq("…closed at 01:00", label("2026-12-15T01:00:00", late), "مغلق الآن، يفتح اليوم 12 ظهراً");

// 2) Tonight extended to 00:30 (salon day 2026-12-14).
const ext = { "2026-12-14": "00:30" };
eq("extended: the label names the new close", label("2026-12-14T15:00:00", week, ext), "مفتوح الآن، يغلق 12:30 ليلاً");
eq("extended: open after the fixed close", label("2026-12-14T22:30:00", week, ext), "مفتوح الآن، يغلق 12:30 ليلاً");
eq("extended: open after midnight (yesterday's salon day)", label("2026-12-15T00:15:00", week, ext), "مفتوح الآن، يغلق 12:30 ليلاً");
eq("extended: closed at its end", label("2026-12-15T00:30:00", week, ext), "مغلق الآن، يفتح اليوم 12 ظهراً");
eq("another day's extension changes nothing tonight", label("2026-12-14T22:30:00", week, { "2026-12-15": "23:30" }), "مغلق الآن، يفتح غداً 12 ظهراً");
eq("an evening extension (23:30, before midnight)", label("2026-12-14T23:00:00", week, { "2026-12-14": "23:30" }), "مفتوح الآن، يغلق 11:30 مساءً");

// 3) A day whose fixed close is already after midnight, extended further.
eq("01:00 extended to 02:30: open at 01:45", label("2026-12-15T01:45:00", late, { "2026-12-14": "02:30" }), "مفتوح الآن، يغلق 2:30 ليلاً");
eq("…closed at 02:30", label("2026-12-15T02:30:00", late, { "2026-12-14": "02:30" }), "مغلق الآن، يفتح اليوم 12 ظهراً");

// 4) Never earlier: an extension earlier than the fixed close is ignored (the database refuses it anyway).
eq("an earlier «extension» is ignored", label("2026-12-14T21:30:00", week, { "2026-12-14": "21:00" }), "مفتوح الآن، يغلق 10 مساءً");
// A closed day never opens because of one.
eq("a closed day stays closed", label("2026-12-18T15:00:00", week, { "2026-12-18": "23:00" }), "مغلق الآن، يفتح غداً 12 ظهراً");

// 5) Month and year boundaries: yesterday's date is plain calendar arithmetic.
eq("the night of Dec 31 into Jan 1", label("2027-01-01T00:20:00", week, { "2026-12-31": "01:00" }), "مفتوح الآن، يغلق 1 ليلاً");
eq("the night of Nov 30 into Dec 1", label("2026-12-01T00:20:00", week, { "2026-11-30": "01:00" }), "مفتوح الآن، يغلق 1 ليلاً");

console.log(fail === 0 ? "\nopen-now: all ok" : `\nopen-now: ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
