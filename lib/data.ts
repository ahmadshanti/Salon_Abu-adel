import * as q from './queries';
import { supabase } from './supabase';

/* The queries of lib/queries.ts bound to the app's client: what screens import. Types come from lib/queries.ts. */

export const getWeek = () => q.getWeek(supabase);
export const getExtensions = () => q.getExtensions(supabase);
export const getServices = () => q.getServices(supabase);
export const getBarbers = () => q.getBarbers(supabase);
export const getCatalog = () => q.getCatalog(supabase);
export const getGallery = () => q.getGallery(supabase);
export const getProduct = (slug: string) => q.getProduct(supabase, slug);
export const getCartPrices = (variantIds: string[]) => q.getCartPrices(supabase, variantIds);
export const getAvailability = (serviceId: string, barberId: string, secondServiceId: string | null = null) =>
  q.getAvailability(supabase, serviceId, barberId, secondServiceId);

export const getMyProfile = (userId: string) => q.getMyProfile(supabase, userId);
export const updateMyProfile = (userId: string, input: { full_name: string; area: string; phone: string }) =>
  q.updateMyProfile(supabase, userId, input);
export const getMyBookings = (userId: string) => q.getMyBookings(supabase, userId);
export const getMyFlag = (userId: string) => q.getMyFlag(supabase, userId);
export const cancelMyBooking = (bookingId: string) => q.cancelMyBooking(supabase, bookingId);
export const getRescheduleOptions = (bookingId: string, barberId: string | null) =>
  q.getRescheduleOptions(supabase, bookingId, barberId);
export const rescheduleMyBooking = (input: { bookingId: string; barberId: string; startsAt: string; key: string }) =>
  q.rescheduleMyBooking(supabase, input);
