import * as Crypto from 'expo-crypto';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RESCHEDULE_MAX, dayChip, dayInWords, formatSlot, formatWhen, salonDay, type RescheduleDay } from '../../lib/bookings';
import { cancelMyBooking, getRescheduleOptions, rescheduleMyBooking } from '../../lib/data';
import { CANCEL_MESSAGES, GROUP_NO_MOVE, RESCHEDULE_MESSAGES as REFUSAL, type RescheduleRefusal } from '../../lib/queries';
import { colors, font, radius, space, TOUCH } from '../../lib/theme';
import { whatsappUrl } from '../../lib/whatsapp';
import { Alert } from '../Alert';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';

/*
  The website's CancelBooking (src/components/booking/CancelBooking.tsx). «ألغِ الموعد» opens a sheet: on top «بدك
  تغيّر الوقت؟» with the free days and times (the same barber first, another on request), under it «لا، ألغي الموعد»,
  which cancels. Less than 2 hours before the start neither is possible from the app; the customer is sent to the
  salon on WhatsApp instead. Two services in one booking can't be moved (P0064): the sheet only cancels, and the
  first's card cancels both or the second alone.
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
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState<Moved | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<'too_late' | 'changed' | 'failed' | null>(null);
  const contact = whatsappUrl(`مرحباً صالون عدلي، بخصوص موعدي رقم ${code}.`);

  if (cancelError === 'too_late' || !cancellable) {
    return (
      <AppText style={styles.muted}>
        الإلغاء وتغيير الوقت من الموقع يتوقفان قبل الموعد بساعتين. إذا لم تستطع الحضور{' '}
        <AppText style={styles.link} onPress={() => Linking.openURL(contact).catch(() => {})} accessibilityRole="link">
          تواصل مع الصالون
        </AppText>
        .
      </AppText>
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
      <Button variant="danger" onPress={() => setOpen(true)} style={styles.start}>
        ألغِ الموعد
      </Button>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <AppText style={styles.title} accessibilityRole="header">
              {moved ? 'تغيّر وقت موعدك' : inGroup ? 'ألغِ الموعد' : 'بدك تغيّر الوقت؟'}
            </AppText>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
            >
              <AppText style={styles.closeText}>×</AppText>
            </Pressable>
          </View>

          {moved ? (
            <View style={[styles.body, styles.part, { paddingBottom: insets.bottom + space[8] }]}>
              <AppText style={styles.movedTo} accessibilityLiveRegion="polite">
                تمام، موعدك صار <AppText style={font(600)}>{formatWhen(moved.starts_at)}</AppText> مع {moved.barber_name_ar}.
              </AppText>
              <Button variant="primary" block onPress={close}>
                تمام
              </Button>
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
              onMoved={setMoved}
              cancelPart={
                <View style={styles.cancelPart}>
                  {(cancelError === 'changed' || cancelError === 'failed') && <Alert>{CANCEL_MESSAGES[cancelError]}</Alert>}
                  {pairSecond ? (
                    <>
                      {/* The first cancels both (cancel_my_booking); the second only itself. */}
                      <Button variant="danger" block disabled={cancelling} onPress={() => cancel(bookingId)}>
                        {cancelling ? 'جارٍ الإلغاء…' : 'ألغِ الموعد كله'}
                      </Button>
                      <Button variant="danger" block disabled={cancelling} onPress={() => cancel(pairSecond.id)}>
                        {cancelling ? 'جارٍ الإلغاء…' : `ألغِ ${pairSecond.name_ar} بس`}
                      </Button>
                    </>
                  ) : (
                    <Button variant="danger" block disabled={cancelling} onPress={() => cancel(bookingId)}>
                      {cancelling ? 'جارٍ الإلغاء…' : inGroup ? 'ألغِ الموعد' : 'لا، ألغي الموعد'}
                    </Button>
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
        contentContainerStyle={{ paddingBottom: (showBar ? space[4] : bottomInset + space[8]) }}
        keyboardShouldPersistTaps="handled"
      >
        {closed && problem ? (
          <View style={styles.part}>
            <AppText style={styles.muted}>{REFUSAL[problem].text}</AppText>
          </View>
        ) : (
          <View style={styles.part}>
            {barbers.length > 1 && (
              <View style={styles.chips} accessibilityLabel="الحلاق">
                {barbers.map((b) => (
                  <Chip
                    key={b.id}
                    label={`${b.name_ar}${b.id === barberId ? ' (حلاقك)' : ''}`}
                    on={b.id === barber}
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
              <Alert action={{ label: 'أعد المحاولة', onPress: () => setReloads((n) => n + 1) }}>{REFUSAL[current.refusal].text}</Alert>
            ) : !ready ? (
              <AppText style={styles.hint}>جارٍ تحميل الأوقات…</AppText>
            ) : !ready.days.some((d) => d.slots.length > 0) ? (
              <AppText style={styles.noTimes}>ما في أوقات فاضية عند هالحلاق بالأيام الجاية.</AppText>
            ) : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayStrip} contentContainerStyle={styles.dayRow}>
                  {ready.days.map((d) => {
                    const label = dayChip(d.day, ready.at);
                    const note = d.closed ? 'مغلق' : d.slots.length === 0 ? 'ممتلئ' : null;
                    const on = d.day === day;
                    return (
                      <Pressable
                        key={d.day}
                        disabled={!!note}
                        onPress={() => {
                          setDay(d.day);
                          setSlot(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: !!note }}
                        accessibilityLabel={`${label.name}، ${note ?? label.date}`}
                        style={[styles.day, on && styles.dayOn, note && styles.dayBlocked]}
                      >
                        <AppText style={[styles.dayName, on && styles.dayTextOn, note && styles.dayMuted]}>{label.name}</AppText>
                        <AppText style={[styles.dayDate, on && styles.dayTextOn, note && styles.dayMuted]}>{note ?? label.date}</AppText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {chosen && (
                  <View style={styles.times} accessibilityLabel={`الأوقات يوم ${dayInWords(chosen.day)}`}>
                    {rowsOf3(chosen.slots).map((row, i) => (
                      <View key={i} style={styles.timeRow}>
                        {row.map((iso, j) =>
                          iso ? (
                            <Pressable
                              key={iso}
                              onPress={() => setSlot(iso)}
                              accessibilityRole="button"
                              accessibilityState={{ selected: iso === slot }}
                              style={[styles.time, iso === slot && styles.timeOn]}
                            >
                              <AppText style={[styles.timeText, iso === slot && styles.timeTextOn]}>{formatSlot(iso)}</AppText>
                            </Pressable>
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

            {problem && <Alert>{REFUSAL[problem].text}</Alert>}
          </View>
        )}

        {cancelPart}
      </ScrollView>

      {/* Pinned to the sheet's bottom while the times scroll: the choice and the red confirm (a booking button). */}
      {showBar && slot && (
        <View style={[styles.confirmBar, { paddingBottom: bottomInset + space[4] }]}>
          <AppText style={styles.confirmWhen}>
            الوقت الجديد: <AppText style={font(600)}>{formatWhen(slot)}</AppText>
          </AppText>
          <Button variant="book" block onPress={confirm} disabled={sending}>
            {sending ? 'جارٍ تغيير الوقت…' : 'غيّر الموعد'}
          </Button>
        </View>
      )}
    </>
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
  muted: { fontSize: 14, lineHeight: 14 * 1.7, color: colors.inkMuted },
  link: { ...font(500), fontSize: 14, color: colors.accentInk, textDecorationLine: 'underline' },
  sheet: { flex: 1, backgroundColor: colors.ground },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingTop: space[4],
    paddingBottom: space[3],
    paddingHorizontal: space[6],
  },
  title: { ...font(700), fontSize: 20, lineHeight: 20 * 1.35, flex: 1 },
  close: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  closePressed: { backgroundColor: colors.surfaceSunk },
  closeText: { fontSize: 28, lineHeight: 32, color: colors.inkMuted, textAlign: 'center' },
  body: { flex: 1, paddingHorizontal: space[6] },
  part: { gap: space[4] },
  cancelPart: {
    gap: space[3],
    marginTop: space[6],
    paddingTop: space[4],
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  movedTo: { fontSize: 16, lineHeight: 16 * 1.6 },
  hint: { fontSize: 14, lineHeight: 21, color: colors.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  dayStrip: { marginHorizontal: -space[6] },
  dayRow: { gap: space[2], paddingVertical: space[1], paddingHorizontal: space[6] },
  day: {
    minWidth: 76,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: space[2],
    paddingHorizontal: space[3],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
  },
  dayOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  dayBlocked: { borderStyle: 'dashed', borderColor: colors.line, backgroundColor: 'transparent' },
  dayName: { ...font(600), fontSize: 15, lineHeight: 22, textAlign: 'center' },
  dayDate: { fontSize: 13, lineHeight: 19, opacity: 0.85, textAlign: 'center' },
  dayTextOn: { color: colors.onAccent },
  dayMuted: { color: colors.inkMuted },
  times: { gap: space[2] },
  timeRow: { flexDirection: 'row', gap: space[2] },
  time: {
    flex: 1,
    minHeight: 48,
    padding: space[2],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeGap: { flex: 1 },
  timeOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  timeText: { ...font(500), fontSize: 15, lineHeight: 20, textAlign: 'center', fontVariant: ['tabular-nums'] },
  timeTextOn: { color: colors.onAccent },
  noTimes: {
    padding: space[4],
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunk,
    color: colors.inkMuted,
    fontSize: 15,
    textAlign: 'center',
  },
  confirmBar: {
    gap: space[2],
    paddingTop: space[3],
    paddingHorizontal: space[6],
    backgroundColor: colors.ground,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  confirmWhen: { fontSize: 15, lineHeight: 22 },
});
