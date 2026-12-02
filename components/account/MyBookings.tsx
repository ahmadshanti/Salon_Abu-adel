import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BOOKING_STATUS, canCancelOnline, formatDay, formatSlot, formatWhen, type BookingStatus } from '../../lib/bookings';
import { formatPrice } from '../../lib/format';
import type { Barber, MyBooking } from '../../lib/queries';
import { colors, hairline, layout, radius, space, ui } from '../../lib/theme';
import { Button } from '../ui/Button';
import { ListGroup, ListRow } from '../ui/List';
import { Notice } from '../ui/Notice';
import { Skeleton, SkeletonText } from '../ui/Skeleton';
import { Text } from '../ui/Text';
import { CancelBooking } from './CancelBooking';

/*
  «مواعيدي» (the website's MyBookings): the no-show flag if one is open, the coming bookings as cards on top (each
  with cancelling and moving), then the history as list rows (D6). The website's «كيف كانت زيارتك؟» line is off
  there (SALON.reviewsEnabled false), so not here.
*/

export type BookingsData =
  | { kind: 'error' }
  | { kind: 'ready'; rows: MyBooking[]; flag: { flagged_at: string } | null; barbers: Barber[] | null; at: Date };

/** The history's rows shown before «السجل كله». */
const HISTORY_SHOWN = 3;

export function MyBookings({ data, onChanged }: { data: BookingsData | null; onChanged: () => void }) {
  const [allHistory, setAllHistory] = useState(false);

  if (!data) return <BookingsSkeleton />;

  if (data.kind === 'error') {
    return (
      <Section>
        <Notice action={{ label: 'أعد المحاولة', onPress: onChanged }}>تعذّر تحميل مواعيدك الآن. حاول مرة أخرى بعد قليل.</Notice>
      </Section>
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
  const shownPast = allHistory ? past : past.slice(0, HISTORY_SHOWN);

  return (
    <View style={styles.sections}>
      <Section>
        {flag && (
          <Notice>
            <Text variant="callout" weight={600}>
              على حسابك وسم «تخلّف عن موعد»
            </Text>
            {'\n'}
            لم تحضر موعداً سابقاً ({formatDay(flag.flagged_at)}). مواعيدك الجديدة تبقى بانتظار تأكيد الصالون حتى يرفع الصالون
            الوسم.
          </Notice>
        )}

        {upcoming.length === 0 ? (
          <View style={[styles.card, styles.empty]}>
            <Text variant="callout" tone="muted">
              ليس عندك موعد قادم.
            </Text>
            <Button title="احجز موعد" variant="book" size="small" onPress={() => router.navigate('/booking')} />
          </View>
        ) : (
          cards.map((b) => {
            const second = secondOf(b);
            return (
              <View key={b.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <Text variant="headline" style={styles.grow}>
                    {formatWhen(b.starts_at)}
                  </Text>
                  <Status status={b.status} />
                </View>
                <Text variant="footnote" tone="muted">
                  {second ? `${b.service_name_ar}، وبعدها ${second.service_name_ar} (${formatSlot(second.starts_at)})` : b.service_name_ar} مع{' '}
                  {b.barber_name_ar ?? 'الصالون'} · {formatPrice(b.price_ils + (second?.price_ils ?? 0))} · {'⁦'}
                  {second ? `${b.code} · ${second.code}` : b.code}
                  {'⁩'}
                </Text>
                <View style={styles.cardFoot}>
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
              </View>
            );
          })
        )}
      </Section>

      {past.length > 0 && (
        <ListGroup title="السجل">
          {[
            ...shownPast.map((b) => (
              <ListRow
                key={b.id}
                title={formatWhen(b.starts_at)}
                subtitle={[
                  `${b.service_name_ar} · ⁦${b.code}⁩`,
                  b.cancel_reason && b.cancelled_by !== 'customer' ? `السبب: ${b.cancel_reason}` : null,
                ]
                  .filter(Boolean)
                  .join('\n')}
                value={b.status === 'cancelled' && b.cancelled_by === 'salon' ? 'ألغاه الصالون' : BOOKING_STATUS[b.status]}
              />
            )),
            ...(past.length > HISTORY_SHOWN
              ? [
                  <ListRow
                    key="more"
                    title={allHistory ? 'أقل' : `السجل كله (${past.length})`}
                    chevron={false}
                    onPress={() => setAllHistory(!allHistory)}
                  />,
                ]
              : []),
          ]}
        </ListGroup>
      )}
    </View>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="footnote" tone="muted" weight={500} style={styles.title} accessibilityRole="header">
        مواعيدي
      </Text>
      {children}
    </View>
  );
}

/** The coming booking's card, while it loads. */
function BookingsSkeleton() {
  return (
    <Section>
      <View style={styles.card} accessibilityLabel="جارٍ تحميل مواعيدك…">
        <Skeleton height={layout.compact / 2} width="60%" />
        <SkeletonText variant="footnote" />
      </View>
    </Section>
  );
}

function Status({ status }: { status: BookingStatus }) {
  const tone = status === 'confirmed' || status === 'completed' ? 'accent' : 'muted';
  return (
    <View style={[styles.status, tone === 'accent' && styles.statusGreen]}>
      <Text variant="caption" weight={500} tone={tone}>
        {BOOKING_STATUS[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: layout.sectionGap },
  section: { gap: space[2] },
  title: { paddingHorizontal: layout.cardPadding },
  card: {
    gap: space[2],
    padding: layout.cardPadding,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: ui.separator,
    backgroundColor: ui.card,
  },
  empty: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  cardFoot: { marginStart: -space[2] },
  grow: { flex: 1 },
  status: {
    paddingVertical: space[1] / 2,
    paddingHorizontal: space[2],
    borderRadius: radius.pill,
    backgroundColor: ui.fill,
  },
  statusGreen: { backgroundColor: colors.accentWash },
});
