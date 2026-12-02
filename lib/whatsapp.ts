import { WHATSAPP_NUMBER } from './config';
import { localForm } from './phone';

/* The salon's WhatsApp and phone links (the website's src/lib/whatsapp.ts, without the order message). */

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
