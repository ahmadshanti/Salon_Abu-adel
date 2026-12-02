import * as Crypto from 'expo-crypto';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react-native';
import { Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RESCHEDULE_MAX, dayChip, dayInWords, formatSlot, formatWhen, salonDay, type RescheduleDay } from '../../lib/bookings';
import { cancelMyBooking, getRescheduleOptions, rescheduleMyBooking } from '../../lib/data';
import { CANCEL_MESSAGES, RESCHEDULE_MESSAGES as REFUSAL, type RescheduleRefusal } from '../../lib/queries';
import { colors, hairline, layout, radius, space, TOUCH, ui } from '../../lib/theme';
import { whatsappUrl } from '../../lib/whatsapp';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Notice } from '../ui/Notice';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';

/*
  The website's CancelBooking (src/components/booking/CancelBooking.tsx). «ألغِ الموعد» opens a sheet: on top «بدك
  تغيّر الوقت؟» with the free days and times (the same barber first, another on request), under it «لا، ألغي الموعد»,
  which cancels. Less than 2 hours before the start neither is possible from the app; the customer is sent to the
  salon on WhatsApp instead. Two services in one booking can't be moved (P0064): the sheet only cancels, and the
  first's card cancels both or the second alone.
  D6: the same sheet (iOS's page sheet) in the app's components: the days and times as on احجز, the cancel as red
  text (never a red fill), the move's confirm red (a booking button).
*/

type Props = {
  bookingId: string;
  code: string;
  /** The booking's start (ISO): the sheet opens on its day. */
  startsAt: string;
  /** 2 hours or more before the start, when the list was drawn; moving has the same limit. */
  cancellable: boolean;
  barberId: string;
  /** The salon's active barbers, in their order (the public list). */
  barbers: { id: string; name_ar: string }[];
  rescheduleCount: number;
  inGroup: boolean;
  pairSecond: { id: string; name_ar: string } | null;
  /** The booking changed (cancelled or moved): the list loads again. */
  onChanged: () => void;
};

type Moved = { starts_at: string; barber_name_ar: string };

export function CancelBooking({ bookingId, code, startsAt, cancellable, barberId, barbers, rescheduleCount, inGroup, pairSecond, onChanged }: Props) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState<Moved | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<'too_late' | 'changed' | 'failed' | null>(null);
  const contact = whatsappUrl(`مرحباً صالون عدلي، بخصوص موعدي رقم ${code}.`);

  if (cancelError === 'too_late' || !cancellable) {
    return (
      <View style={styles.late}>
        <Text variant="footnote" tone="muted">
          الإلغاء وتغيير الوقت من الموقع يتوقفان قبل الموعد بساعتين. إذا لم تستطع الحضور تواصل مع الصالون.
        </Text>
        <Button
          title="تواصل مع الصالون"
          variant="plain"
          size="small"
          onPress={() => Linking.openURL(contact).catch(() => {})}
          style={styles.start}
        />
      </View>
    );
  }

  const close = () => {
    setOpen(false);
    if (moved) onChanged();
    setMoved(null);
    setCancelError(null);
  };

  async function cancel(id: string) {
    if (cancelling) return;
    setCancelling(true);
    setCancelError(null);
    const r = await cancelMyBooking(id);
    setCancelling(false);
    if (r.done) {
      setOpen(false);
      onChanged();
      return;
    }
    if (r.error === 'too_late') setOpen(false);
    setCancelError(r.error);
  }

  return (
    <>
      <Button title="ألغِ الموعد أو غيّر وقته" variant="plain" size="small" onPress={() => setOpen(true)} style={styles.start} />
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <View style={styles.sheet}>
          <View style={[styles.head, { paddingHorizontal: margin }]}>
            <Text variant="title" style={styles.title} accessibilityRole="header">
              {moved ? 'تغيّر وقت موعدك' : inGroup ? 'ألغِ الموعد' : 'بدك تغيّر الوقت؟'}
            </Text>
            <PressableScale onPress={close} accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
              <View style={styles.closeDisc}>
                <X size={16} color={colors.inkMuted} strokeWidth={2.5} />
              </View>
            </PressableScale>
          </View>

          {moved ? (
            <View style={[styles.part, { paddingHorizontal: margin, paddingBottom: insets.bottom + space[8] }]}>
              <Text variant="body" accessibilityLiveRegion="polite">
                تمام، موعدك صار <Text weight={600}>{formatWhen(moved.starts_at)}</Text> مع {moved.barber_name_ar}.
              </Text>
              <Button title="تمام" variant="primary" block onPress={close} />
            </View>
          ) : (
            <Reschedule
              bookingId={bookingId}
              ownDay={salonDay(new Date(startsAt))}
              barberId={barberId}
              barbers={barbers}
              moved={rescheduleCount >= RESCHEDULE_MAX}
              inGroup={inGroup}
              bottomInset={insets.bottom}
              margin={margin}
              onMoved={setMoved}
              cancelPart={
                <View style={styles.cancelPart}>
                  {(cancelError === 'changed' || cancelError === 'failed') && <Notice>{CANCEL_MESSAGES[cancelError]}</Notice>}
                  {pairSecond ? (
                    <>
                      {/* The first cancels both (cancel_my_booking); the second only itself. */}
                      <Button
                        title={cancelling ? 'جارٍ الإلغاء…' : 'ألغِ الموعد كله'}
                        variant="plain"
                        destructive
                        block
                        disabled={cancelling}
                        haptic="warning"
                        onPress={() => cancel(bookingId)}
                      />
                      <Button
                        title={cancelling ? 'جارٍ الإلغاء…' : `ألغِ ${pairSecond.name_ar} بس`}
                        variant="plain"
                        destructive
                        block
                        disabled={cancelling}
                        haptic="warning"
                        onPress={() => cancel(pairSecond.id)}
                      />
                    </>
                  ) : (
                    <Button
                      title={cancelling ? 'جارٍ الإلغاء…' : inGroup ? 'ألغِ الموعد' : 'لا، ألغي الموعد'}
                      variant="plain"
                      destructive
                      block
                      disabled={cancelling}
                      haptic="warning"
                      onPress={() => cancel(bookingId)}
                    />
                  )}
                </View>
              }
            />
          )}
        </View>
      </Modal>
    </>
  );
}

type Load = { key: string; kind: 'error'; refusal: RescheduleRefusal } | { key: string; kind: 'ready'; days: RescheduleDay[]; at: Date };

function Reschedule({
  bookingId,
  ownDay,
  barberId,
  barbers,
  moved,
  inGroup,
  bottomInset,
  margin,
  onMoved,
  cancelPart,
}: {
  bookingId: string;
  /** The booking's salon date: the first day shown when it has a free time. */
  ownDay: string;
  barberId: string;
  barbers: { id: string; name_ar: string }[];
  moved: boolean;
  inGroup: boolean;
  bottomInset: number;
  margin: number;
  onMoved: (to: Moved) => void;
  cancelPart: ReactNode;
}) {
  // Their own barber first; one no longer on the site can't take bookings, so the first one who can.
  const [barber, setBarber] = useState(barbers.some((b) => b.id === barberId) ? barberId : (barbers[0]?.id ?? barberId));
  const [reloads, setReloads] = useState(0);
  const [load, setLoad] = useState<Load | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<RescheduleRefusal | null>(inGroup ? 'group' : moved ? 'limit' : null);
  // One idempotency key per chosen time: a retry of the same choice is answered, never moved twice.
  const keys = useRef(new Map<string, string>());

  const key = `${barber}|${reloads}`;
  const current = load && load.key === key ? load : null;
  const closed = problem !== null && !!REFUSAL[problem].closed;

  useEffect(() => {
    if (closed) return;
    let live = true;
    getRescheduleOptions(bookingId, barber)
      .then((r) => {
        if (!live) return;
        if ('error' in r) {
          setLoad({ key, kind: 'error', refusal: r.error });
          if (REFUSAL[r.error].closed) setProblem(r.error);
          return;
        }
        setLoad({ key, kind: 'ready', days: r.days, at: new Date() });
        // The day already chosen, else the booking's own day, else the first day with a free time.
        const free = (d: string | null) => r.days.find((x) => x.day === d && x.slots.length > 0)?.day;
        setDay((cur) => free(cur) ?? free(ownDay) ?? r.days.find((x) => x.slots.length > 0)?.day ?? null);
        setSlot((cur) => (cur && r.days.some((d) => d.slots.includes(cur)) ? cur : null));
      })
      .catch(() => {
        if (live) setLoad({ key, kind: 'error', refusal: 'failed' });
      });
    return () => {
      live = false;
    };
  }, [bookingId, ownDay, barber, key, closed]);

  const ready = current?.kind === 'ready' ? current : null;
  const chosen = ready?.days.find((d) => d.day === day) ?? null;

  async function confirm() {
    if (!slot || sending) return;
    const choice = `${barber}|${slot}`;
    let k = keys.current.get(choice);
    if (!k) {
      k = Crypto.randomUUID();
      keys.current.set(choice, k);
    }
    setSending(true);
    setProblem(null);
    const r = await rescheduleMyBooking({ bookingId, barberId: barber, startsAt: slot, key: k });
    setSending(false);
    if (!r.ok) {
      setProblem(r.error);
      if (r.error === 'taken' || r.error === 'day_taken') {
        setSlot(null);
        setReloads((n) => n + 1);
      }
      return;
    }
    onMoved({ starts_at: r.starts_at, barber_name_ar: r.barber_name_ar });
  }

  const showBar = !!slot && !closed;

  return (
    <>
      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingHorizontal: margin, paddingBottom: showBar ? space[4] : bottomInset + space[8] }}
        keyboardShouldPersistTaps="handled"
      >
        {closed && problem ? (
          <View style={styles.part}>
            <Text variant="callout" tone="muted">
              {REFUSAL[problem].text}
            </Text>
          </View>
        ) : (
          <View style={styles.part}>
            {barbers.length > 1 && (
              <View style={styles.chips} accessibilityLabel="الحلاق">
                {barbers.map((b) => (
                  <Chip
                    key={b.id}
                    label={`${b.name_ar}${b.id === barberId ? ' (حلاقك)' : ''}`}
                    selected={b.id === barber}
                    onPress={() => {
                      if (b.id === barber) return;
                      setBarber(b.id);
                      setSlot(null);
                      setProblem(null);
                    }}
                  />
                ))}
              </View>
            )}

            {current?.kind === 'error' ? (
              <Notice action={{ label: 'أعد المحاولة', onPress: () => setReloads((n) => n + 1) }}>{REFUSAL[current.refusal].text}</Notice>
            ) : !ready ? (
              <TimesSkeleton />
            ) : !ready.days.some((d) => d.slots.length > 0) ? (
              <View style={styles.noTimes}>
                <Text variant="callout" tone="muted" align="center">
                  ما في أوقات فاضية عند هالحلاق بالأيام الجاية.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -margin }}
                  contentContainerStyle={[styles.dayRow, { paddingHorizontal: margin }]}
                >
                  {ready.days.map((d) => {
                    const label = dayChip(d.day, ready.at);
                    const note = d.closed ? 'مغلق' : d.slots.length === 0 ? 'ممتلئ' : null;
                    const on = d.day === day;
                    return (
                      <PressableScale
                        key={d.day}
                        disabled={!!note}
                        haptic="selection"
                        onPress={() => {
                          setDay(d.day);
                          setSlot(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: !!note }}
                        accessibilityLabel={`${label.name}، ${note ?? label.date}`}
                        style={[styles.day, on && styles.dayOn, note && styles.dayBlocked]}
                      >
                        <Text variant="callout" weight={600} align="center" tone={on ? 'onAccent' : note ? 'muted' : 'ink'}>
                          {label.name}
                        </Text>
                        <Text variant="footnote" align="center" tabular tone={on ? 'onAccent' : 'muted'}>
                          {note ?? label.date}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </ScrollView>
                {chosen && (
                  <View style={styles.times} accessibilityLabel={`الأوقات يوم ${dayInWords(chosen.day)}`}>
                    {rowsOf3(chosen.slots).map((row, i) => (
                      <View key={i} style={styles.timeRow}>
                        {row.map((iso, j) =>
                          iso ? (
                            <PressableScale
                              key={iso}
                              haptic="selection"
                              onPress={() => setSlot(iso)}
                              accessibilityRole="button"
                              accessibilityState={{ selected: iso === slot }}
                              style={[styles.time, iso === slot && styles.timeOn]}
                            >
                              <Text variant="callout" weight={600} tabular align="center" tone={iso === slot ? 'onAccent' : 'ink'}>
                                {formatSlot(iso)}
                              </Text>
                            </PressableScale>
                          ) : (
                            <View key={`gap${j}`} style={styles.timeGap} />
                          ),
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {problem && <Notice>{REFUSAL[problem].text}</Notice>}
          </View>
        )}

        {cancelPart}
      </ScrollView>

      {/* Pinned to the sheet's bottom while the times scroll: the choice and the red confirm (a booking button). */}
      {showBar && slot && (
        <View style={[styles.confirmBar, { paddingHorizontal: margin, paddingBottom: bottomInset + space[4] }]}>
          <Text variant="callout">
            الوقت الجديد: <Text variant="callout" weight={600}>{formatWhen(slot)}</Text>
          </Text>
          <Button
            title={sending ? 'جارٍ تغيير الوقت…' : 'غيّر الموعد'}
            variant="book"
            block
            onPress={confirm}
            disabled={sending}
            loading={sending}
            haptic="success"
          />
        </View>
      )}
    </>
  );
}

/** The days and a few rows of times, while they load. */
function TimesSkeleton() {
  return (
    <View style={styles.part} accessibilityLabel="جارٍ تحميل الأوقات…">
      <View style={styles.dayRow}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width={layout.button + space[6]} height={layout.button + space[4]} />
        ))}
      </View>
      {[0, 1, 2].map((r) => (
        <View key={r} style={styles.timeRow}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.timeGap}>
              <Skeleton height={layout.row} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Three times to a row, the last row padded (BookingFlow's grid). */
function rowsOf3(list: string[]): (string | null)[][] {
  const rows: (string | null)[][] = [];
  for (let i = 0; i < list.length; i += 3) {
    const row: (string | null)[] = list.slice(i, i + 3);
    while (row.length < 3) row.push(null);
    rows.push(row);
  }
  return rows;
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  late: { alignItems: 'flex-start' },
  sheet: { flex: 1, backgroundColor: ui.background, direction: 'rtl' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingTop: space[5],
    paddingBottom: space[4],
  },
  title: { flex: 1 },
  close: { width: TOUCH, height: TOUCH, alignItems: 'flex-end', justifyContent: 'center' },
  closeDisc: { width: layout.closeDisc, height: layout.closeDisc, borderRadius: radius.pill, backgroundColor: ui.fill, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  part: { gap: space[4] },
  cancelPart: {
    gap: space[1],
    marginTop: space[6],
    paddingTop: space[3],
    borderTopWidth: hairline,
    borderTopColor: ui.separator,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  dayRow: { flexDirection: 'row', gap: space[2], paddingVertical: space[1] },
  day: {
    minWidth: layout.button + space[6],
    minHeight: layout.button + space[4],
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space[2],
    paddingHorizontal: space[3],
    borderWidth: hairline,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: ui.card,
  },
  dayOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  dayBlocked: { borderStyle: 'dashed', backgroundColor: ui.fill },
  times: { gap: space[2] },
  timeRow: { flexDirection: 'row', gap: space[2] },
  time: {
    flex: 1,
    minHeight: layout.row,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: hairline,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: ui.card,
  },
  timeOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  timeGap: { flex: 1 },
  noTimes: { padding: layout.cardPadding, borderRadius: radius.md, borderWidth: hairline, borderStyle: 'dashed', borderColor: colors.lineStrong },
  confirmBar: {
    gap: space[2],
    paddingTop: space[3],
    backgroundColor: ui.card,
    borderTopWidth: hairline,
    borderTopColor: ui.separator,
  },
});
