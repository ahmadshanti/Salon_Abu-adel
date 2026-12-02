import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { REMINDER_KIND } from '../lib/reminders';

/**
 * A tap on «موعدك بعد نص ساعة» (also the one that started the app) opens حسابي, where «مواعيدي» is. Mounted with the
 * stack (app/_layout.tsx), on the phone only.
 */
export function ReminderTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    if (response.notification.request.content.data?.kind !== REMINDER_KIND) return;
    Notifications.clearLastNotificationResponse();
    // After the stack's first frame, so the tab is there to go to.
    const t = setTimeout(() => router.navigate('/account'), 0);
    return () => clearTimeout(t);
  }, [response]);
  return null;
}
