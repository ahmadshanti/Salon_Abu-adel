import { WHATSAPP_NUMBER } from './config';
import { localForm } from './phone';

/* The salon's WhatsApp and phone links and the order message: the website's src/lib/whatsapp.ts. */

export type OrderLine = {
  name_ar: string;
  /** «أسود، مقاس L»; null for a product without options. */
  variant_name_ar: string | null;
  volume_ml: number | null;
  qty: number;
  line_total_ils: number;
};

/** What place_order() returns (through POST /api/mobile/orders). */
export type PlacedOrder = {
  code: string;
  total_ils: number;
  items: OrderLine[];
};

const shekel = (n: number) => `₪ ${n}`;

/** Message format agreed in the website's design system (docs/design-system/build-stack.md), word for word. */
export function buildOrderMessage(order: PlacedOrder, customerName: string, area?: string) {
  const lines = order.items.map((i) => {
    const variant = i.variant_name_ar ? ` ${i.variant_name_ar}` : '';
    const vol = i.volume_ml ? ` ${i.volume_ml} مل` : '';
    return `• ${i.name_ar}${variant}${vol} × ${i.qty} — ${shekel(i.line_total_ils)}`;
  });
  const who = area?.trim() ? `الاسم: ${customerName.trim()} — المنطقة: ${area.trim()}` : `الاسم: ${customerName.trim()}`;
  return [
    `مرحباً صالون عدلي، أريد تثبيت طلب رقم ${order.code}:`,
    ...lines,
    `المجموع: ${shekel(order.total_ils)}`,
    who,
  ].join('\n');
}

export function whatsappUrl(message: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Plain chat with the salon, no prefilled message. */
export function whatsappChatUrl() {
  return `https://wa.me/${WHATSAPP_NUMBER}`;
}

/** A phone call to the salon (the same number as WhatsApp). */
export function salonTelUrl() {
  return `tel:+${WHATSAPP_NUMBER}`;
}

/** «نسيت كلمة المرور» while the site's email is off: WhatsApp to the salon (PhoneForgotForm's words). */
export const forgotPasswordUrl = (national: string | null) =>
  whatsappUrl(`مرحباً، نسيت كلمة المرور. رقمي: ${national ? localForm(national) : '05…'}`);

/** «ما لقيت وقت بناسبك؟» under the booking times, with what is chosen so far (BookingFlow's NoTimeContact). */
export function noTimeUrl(serviceName?: string, day?: string) {
  const what = [serviceName, day && `يوم ${day}`].filter(Boolean).join(' ');
  return whatsappUrl(
    what ? `مرحبا، بدي أحجز ${what}، وما لقيت وقت مناسب بالموقع.` : 'مرحبا، بدي أحجز، وما لقيت وقت مناسب بالموقع.',
  );
}
