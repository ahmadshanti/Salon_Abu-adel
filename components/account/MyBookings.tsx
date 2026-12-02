import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BOOKING_STATUS, canCancelOnline, formatDay, formatSlot, formatWhen, type BookingStatus } from '../../lib/bookings';
import { formatPrice } from '../../lib/format';
import type { Barber, MyBooking } from '../../lib/queries';
import { colors, font, radius, space } from '../../lib/theme';
import { Alert } from '../Alert';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { CancelBooking } from './CancelBooking';

/*
  «مواعيدي» (the website's MyBookings): the no-show flag if one is open, upcoming bookings with cancelling and moving,
  then the history. The website's «كيف كانت زيارتك؟» line is off there (SALON.reviewsEnabled false), so not here.
*/

export type BookingsData =
  | { kind: 'error' }
  | { kind: 'ready'; rows: MyBooking[]; flag: { flagged_at: string } | null; barbers: Barber[] | null; at: Date };

export function MyBookings({ data, onChanged }: { data: BookingsData; onChanged: () => void }) {
  if (data.kind === 'error') {
    return (
      <View style={styles.section}>
        <AppText style={styles.heading} accessibilityRole="header">
          مواعيدي
        </AppText>
        <Alert action={{ label: 'أعد المحاولة', onPress: onChanged }}>تعذّر تحميل مواعيدك الآن. حاول مرة أخرى بعد قليل.</Alert>
      </View>
    );
  }

  const { rows, flag, barbers, at: now } = data;
  const upcoming = rows
    .filter((r) => (r.status === 'pending' || r.status === 'confirmed') && new Date(r.starts_at) > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = rows.filter((r) => !upcoming.includes(r));
  // Two services in one booking: one card, the first's, with the second beside it while both are still on.
  const secondOf = (r: MyBooking) =>
    r.booking_group_id && r.booking_group_pos === 1
      ? (upcoming.find((x) => x.booking_group_id === r.booking_group_id && x.booking_group_pos === 2) ?? null)
      : null;
  const cards = upcoming.filter(
    (r) => !(r.booking_group_pos === 2 && upcoming.some((x) => x.booking_group_id === r.booking_group_id && x.booking_group_pos === 1)),
  );

  return (
    <View style={styles.section}>
      <AppText style={styles.heading} accessibilityRole="header">
        مواعيدي
      </AppText>

      {flag && (
        <View style={styles.flag}>
          <AppText style={styles.flagTitle}>على حسابك وسم «تخلّف عن موعد»</AppText>
          <AppText style={styles.flagText}>
            لم تحضر موعداً سابقاً ({formatDay(flag.flagged_at)}). مواعيدك الجديدة تبقى بانتظار تأكيد الصالون حتى يرفع الصالون
            الوسم.
          </AppText>
        </View>
      )}

      {upcoming.length === 0 ? (
        <>
          <AppText style={styles.muted}>ليس عندك موعد قادم.</AppText>
          <Button variant="book" block onPress={() => router.navigate('/booking')}>
            احجز موعد
          </Button>
        </>
      ) : (
        cards.map((b) => {
          const second = secondOf(b);
          return (
            <View key={b.id} style={styles.card}>
              <View style={styles.cardHead}>
                <AppText style={styles.cardWhen}>{formatWhen(b.starts_at)}</AppText>
                <Status status={b.status} />
              </View>
              <AppText style={styles.cardMeta}>
                {second ? `${b.service_name_ar}، وبعدها ${second.service_name_ar} (${formatSlot(second.starts_at)})` : b.service_name_ar} مع{' '}
                {b.barber_name_ar ?? 'الصالون'} · {formatPrice(b.price_ils + (second?.price_ils ?? 0))} ·{' '}
                {'⁦'}
                {second ? `${b.code} · ${second.code}` : b.code}
                {'⁩'}
              </AppText>
              <CancelBooking
                bookingId={b.id}
                code={b.code}
                startsAt={b.starts_at}
                cancellable={canCancelOnline(b.starts_at, now)}
                barberId={b.barber_id}
                barbers={barbers ?? [{ id: b.barber_id, name_ar: b.barber_name_ar ?? 'حلاقك' }]}
                rescheduleCount={b.reschedule_count}
                inGroup={b.booking_group_id !== null}
                pairSecond={second ? { id: second.id, name_ar: second.service_name_ar } : null}
                onChanged={onChanged}
              />
            </View>
          );
        })
      )}

      {past.length > 0 && (
        <>
          <AppText style={styles.muted} accessibilityRole="header">
            السجل
          </AppText>
          <View style={styles.history}>
            {past.map((b) => (
              <View key={b.id} style={styles.historyItem}>
                <View style={styles.historyRow}>
                  <AppText style={styles.historyWhen}>{formatWhen(b.starts_at)}</AppText>
                  <Status
                    status={b.status}
                    label={b.status === 'cancelled' && b.cancelled_by === 'salon' ? 'ألغاه الصالون' : undefined}
                  />
                </View>
                <AppText style={styles.cardMeta}>
                  {b.service_name_ar} · {'⁦'}
                  {b.code}
                  {'⁩'}
                </AppText>
                {b.cancel_reason && b.cancelled_by !== 'customer' && <AppText style={styles.reason}>السبب: {b.cancel_reason}</AppText>}
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function Status({ status, label }: { status: BookingStatus; label?: string }) {
  const tone =
    status === 'confirmed' || status === 'completed'
      ? styles.statusGreen
      : status === 'no_show'
        ? styles.statusOud
        : status === 'cancelled' || status === 'rejected'
          ? styles.statusMuted
          : null;
  const text =
    status === 'confirmed' || status === 'completed'
      ? styles.statusGreenText
      : status === 'no_show'
        ? styles.statusOudText
        : status === 'cancelled' || status === 'rejected'
          ? styles.statusMutedText
          : null;
  return (
    <View style={[styles.status, tone]}>
      <AppText style={[styles.statusText, text]}>{label ?? BOOKING_STATUS[status]}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[4] },
  heading: { ...font(600), fontSize: 18, lineHeight: 18 * 1.5 },
  flag: {
    gap: space[1],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.oud,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunk,
  },
  flagTitle: { ...font(700), fontSize: 15, lineHeight: 15 * 1.7 },
  flagText: { fontSize: 15, lineHeight: 15 * 1.7 },
  card: {
    gap: space[3],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  cardWhen: { ...font(600), fontSize: 17, lineHeight: 17 * 1.5, flexShrink: 1 },
  cardMeta: { fontSize: 14, lineHeight: 14 * 1.6, color: colors.inkMuted },
  status: {
    flexShrink: 0,
    paddingVertical: 2,
    paddingHorizontal: space[3],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
  },
  statusText: { fontSize: 13, lineHeight: 13 * 1.5 },
  statusGreen: { borderColor: colors.accentInk },
  statusGreenText: { color: colors.accentInk },
  statusOud: { borderColor: colors.oud },
  statusOudText: { color: colors.oud },
  statusMuted: {},
  statusMutedText: { color: colors.inkMuted },
  muted: { fontSize: 14, lineHeight: 14 * 1.6, color: colors.inkMuted },
  history: { borderTopWidth: 1, borderTopColor: colors.line },
  historyItem: { gap: 2, paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[3] },
  historyWhen: { fontSize: 14, lineHeight: 14 * 1.6, flexShrink: 1 },
  reason: { fontSize: 14, lineHeight: 14 * 1.6 },
});
