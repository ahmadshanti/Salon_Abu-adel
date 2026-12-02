import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BOOKING_STATUS, dayChip, formatSlot, salonDate } from '../../lib/bookings';
import type { MyBooking } from '../../lib/queries';
import { colors, radius, space, text, ui } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';

/*
  The first card on الرئيسية. Signed in with a booking still to come: «موعدك القادم», when (in words: «بكرا، 5:30
  مساءً»), the service and the barber, its status, and «تفاصيل» (حسابي's مواعيدي). Otherwise «احجز موعدك» with the
  salon's next free time and the red booking button (red only here: it books). The seal in a corner, faint, from the
  brand file.
*/

export type HeroState =
  | { kind: 'loading' }
  | { kind: 'booking'; booking: MyBooking }
  | { kind: 'free'; at: string | null };

/** «اليوم 5:30 مساءً», «بكرا 1 ظهراً», «الخميس 14 أكتوبر، 7 مساءً». */
export function whenInWords(iso: string, now = new Date()) {
  const chip = dayChip(salonDate(new Date(iso)), now);
  const near = chip.name === 'اليوم' || chip.name === 'بكرا';
  return near ? `${chip.name} ${formatSlot(iso)}` : `${chip.name} ${chip.date}، ${formatSlot(iso)}`;
}

export function BookingHero({ state }: { state: HeroState }) {
  return (
    <Card elevated padded={false} style={styles.card}>
      <View style={styles.seal} pointerEvents="none">
        <BrandMark kind="seal" tone="mono" color={ui.iconTile} width={150} />
      </View>
      <View style={styles.body}>{state.kind === 'booking' ? <Coming booking={state.booking} /> : <Book state={state} />}</View>
    </Card>
  );
}

function Book({ state }: { state: { kind: 'loading' } | { kind: 'free'; at: string | null } }) {
  return (
    <>
      <View style={styles.texts}>
        <Text variant="title" accessibilityRole="header">
          احجز موعدك
        </Text>
        {state.kind === 'loading' ? (
          <View style={styles.line}>
            <Skeleton width="60%" height={text.callout.fontSize} />
          </View>
        ) : (
          <Text variant="callout" tone="muted">
            {state.at ? `أقرب وقت فاضي: ${whenInWords(state.at)}` : 'اختر الخدمة والوقت اللي بناسبك.'}
          </Text>
        )}
      </View>
      <Button title="احجز موعدك" variant="book" block onPress={() => router.navigate('/booking')} />
    </>
  );
}

function Coming({ booking }: { booking: MyBooking }) {
  const pending = booking.status === 'pending';
  return (
    <>
      <View style={styles.texts}>
        <Text variant="footnote" weight={600} tone="accent">
          موعدك القادم
        </Text>
        <Text variant="title" accessibilityRole="header">
          {whenInWords(booking.starts_at)}
        </Text>
        <Text variant="callout" tone="muted">
          {[booking.service_name_ar, booking.barber_name_ar].filter(Boolean).join('، ')}
        </Text>
        <View style={[styles.status, pending ? styles.statusPending : styles.statusOk]}>
          <Text variant="footnote" weight={500} tone={pending ? 'muted' : 'accent'}>
            {BOOKING_STATUS[booking.status]}
          </Text>
        </View>
      </View>
      <Button title="تفاصيل" variant="secondary" block onPress={() => router.navigate('/account')} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  seal: { position: 'absolute', top: -space[8], left: -space[8] },
  body: { padding: space[5], gap: space[5] },
  texts: { gap: space[1] },
  /** The free-time line's height while it loads, so the card doesn't move. */
  line: { height: text.callout.lineHeight, justifyContent: 'center' },
  status: { alignSelf: 'flex-start', marginTop: space[2], paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: radius.pill },
  statusPending: { backgroundColor: ui.fill },
  statusOk: { backgroundColor: colors.accentWash },
});
