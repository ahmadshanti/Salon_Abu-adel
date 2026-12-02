import { getAvailability, getBarbers, getMyBookings, getMyProfile } from './data';
import type { MyBooking, SalonService } from './queries';

/*
  What الرئيسية's opening says to the person holding the phone: their first name, their coming booking, or the
  salon's next free time. Reads only (the same queries as «احجز» and «حسابي»); nothing here books or changes anything.
*/

/** «أحمد» from «أحمد شنطي»; null without a name. */
export const firstName = (full: string | null | undefined) => full?.trim().split(/\s+/)[0] || null;

/** The signed-in person's first name (profiles.full_name), or null. */
export async function myFirstName(userId: string): Promise<string | null> {
  const profile = await getMyProfile(userId);
  return firstName(profile?.full_name);
}

/** The next booking still to come (pending or confirmed, not started), the earliest; null when there is none. */
export async function myNextBooking(userId: string, now = Date.now()): Promise<MyBooking | null> {
  const bookings = await getMyBookings(userId);
  if (!bookings) return null;
  const coming = bookings
    .filter((b) => (b.status === 'pending' || b.status === 'confirmed') && Date.parse(b.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return coming[0] ?? null;
}

/**
 * The salon's next free time for its first service (the price list's order), with any barber: the earliest start
 * booking_availability offers. Null when it couldn't load or nothing is free in the days it shows.
 */
export async function nextFreeTime(services: SalonService[]): Promise<string | null> {
  const service = services.find((s) => s.bookable_online);
  if (!service) return null;
  const barbers = await getBarbers();
  if (!barbers?.length) return null;
  const days = await Promise.all(barbers.map((b) => getAvailability(service.id, b.id)));
  const slots = days.flatMap((d) => d?.flatMap((day) => (day.closed ? [] : day.slots)) ?? []);
  const now = Date.now();
  const future = slots.filter((s) => Date.parse(s) > now).sort((a, b) => Date.parse(a) - Date.parse(b));
  return future[0] ?? null;
}
