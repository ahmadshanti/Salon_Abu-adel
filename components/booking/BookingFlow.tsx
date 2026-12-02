import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BOOKING_MESSAGES, createBooking } from '../../lib/api';
import {
  BOOKING_STATUS,
  dayChip,
  dayInWords,
  formatSlot,
  formatWhen,
  salonMinutes,
  type AvailabilityDay,
  type PlacedBooking,
} from '../../lib/bookings';
import { getAvailability } from '../../lib/data';
import { formatPrice } from '../../lib/format';
import { haptics } from '../../lib/haptics';
import { PHONE_MESSAGES, localForm, nationalMobile, parseMobile, phoneProblem } from '../../lib/phone';
import { colors, hairline, layout, motion, radius, space, text, ui } from '../../lib/theme';
import { noTimeUrl } from '../../lib/whatsapp';
import { PhoneField, initialPhoneValue, type PhoneValue } from '../PhoneField';
import { TextField } from '../TextField';
import { WhatsAppIcon } from '../icons';
import { BottomBar } from '../ui/BottomBar';
import { Button } from '../ui/Button';
import { NavBar } from '../ui/LargeHeader';
import { ListGroup, ListRow } from '../ui/List';
import { Notice } from '../ui/Notice';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';
import { SuccessCheck } from './SuccessCheck';

/*
  The website's BookingFlow (src/components/booking/BookingFlow.tsx) for the app, the same rules and words, as a guided
  flow inside احجز (design pass D5): one decision per screen, a thin progress bar under the bar and a back chevron:
    1. الخدمة, with the optional second service (the same barber, right after) as a quiet second group;
    2. الحلاق (left out, and chosen, when there is one);
    3. اليوم والوقت: the day strip, the free times in three columns grouped «الظهر» / «المساء» (from
       booking_availability, never cached), and «ما لقيت وقت بناسبك؟» as a quiet row to WhatsApp;
    4. المراجعة: the summary and «بياناتك» (the account's name and number with «تعديل», the fields when either is
       missing or refused), «بتقدر تلغي أونلاين لحد ساعتين قبل الموعد».
  The bottom bar carries what is chosen so far and the action: «التالي», then the red «أكّد الحجز». Signed out,
  everything can be browsed; the review's button is «سجّل الدخول للحجز», over this screen, so every choice is still
  here when the sheet closes. After booking: the success screen with the check, the details and «تم».
  The booking is created only through the website (POST /api/mobile/bookings), one idempotency key per choice; the
  logic below is the one from before the redesign.
*/

export type Service = { id: string; name_ar: string; price_ils: number; duration_min: number };
export type Barber = { id: string; name_ar: string };

/** The signed-in customer, once known: null = signed out. */
export type Known = { userId: string; full_name: string | null; phone: string | null } | null;

/**
 * The last availability answer, tagged with what it was for (`key` = service|second|barber|account|reload count).
 * While the current choice has no answer yet, the step shows «جارٍ تحميل الأيام…». `at`: when the days were loaded.
 */
type Slots = { key: string; kind: 'error' } | { key: string; kind: 'ready'; days: AvailabilityDay[]; at: Date };

type Phase =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'error'; message: string; signIn?: boolean; contact?: boolean }
  | { kind: 'done'; booking: PlacedBooking };

const KEY_STORE = 'adli-booking-key';

/** One idempotency key per choice (service, barber, time): a double tap or a retry reuses it. */
async function bookingKey(sig: string) {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY_STORE)) ?? 'null');
    if (saved?.sig === sig && typeof saved.key === 'string') return saved.key as string;
    const key = Crypto.randomUUID();
    await AsyncStorage.setItem(KEY_STORE, JSON.stringify({ sig, key }));
    return key;
  } catch {
    return Crypto.randomUUID();
  }
}

function forgetBookingKey() {
  AsyncStorage.removeItem(KEY_STORE).catch(() => {});
}

/** Why a day can't be chosen, or null. */
function dayBlocked(d: AvailabilityDay): string | null {
  if (d.closed) return 'مغلق';
  if (d.mine) return 'عندك موعد';
  if (d.slots.length === 0) return 'ممتلئ';
  return null;
}

/** A day that can't even be opened: closed, or the customer already has a booking there. A full day can («ممتلئ»). */
const dayDisabled = (d: AvailabilityDay) => d.closed || d.mine;

const durationLabel = (min: number) => `${min} دقيقة`;

/** A saved number as its owner reads it: «‎+970 0599123456» (prefix, then the local form). */
function shownPhone(phone: string | null | undefined) {
  const p = parseMobile(phone);
  const national = nationalMobile(phone);
  return p && national ? `+${p.prefix} ${localForm(national)}` : null;
}

/** The flow's screens, one decision each; «الحلاق» is left out when there is one barber. */
type Step = 'service' | 'barber' | 'time' | 'review';

export function BookingFlow({
  services,
  barbers,
  known,
  initialServiceId,
  onBooked,
  onDone,
  afterBooking,
}: {
  services: Service[];
  barbers: Barber[];
  /** undefined while the session (and the profile) are read. */
  known: Known | undefined;
  /** A service card on الرئيسية: the flow opens with it chosen, on the next step. */
  initialServiceId?: string | null;
  /** Called once a booking is made (the screen starts a new flow when the tab is left). */
  onBooked?: (booking: PlacedBooking) => void;
  /** «تم» on the success screen. */
  onDone?: () => void;
  /** Under the success screen's details (the reminder's question). */
  afterBooking?: (booking: PlacedBooking) => ReactNode;
}) {
  const signedIn = Boolean(known);
  const initial = services.some((s) => s.id === initialServiceId) ? initialServiceId! : null;
  const [serviceId, setServiceId] = useState<string | null>(initial);
  const [secondId, setSecondId] = useState<string | null>(null);
  // One barber: chosen already and the step hidden (the request still names them).
  const oneBarber = barbers.length === 1;
  const [barberId, setBarberId] = useState<string | null>(oneBarber ? barbers[0].id : null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slots | null>(null);
  const [reloads, setReloads] = useState(0);
  // null = not typed yet: show the profile's value, which may arrive after the first render.
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<PhoneValue | null>(null);
  const name = nameInput ?? known?.full_name ?? '';
  const phone = phoneInput ?? initialPhoneValue(known?.phone);
  const [nameError, setNameError] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  // «بياناتك» shows the account's name and number as text; «تعديل» (or a refused field) opens the fields.
  const [editing, setEditing] = useState(false);

  const steps: Step[] = oneBarber ? ['service', 'time', 'review'] : ['service', 'barber', 'time', 'review'];
  const [step, setStep] = useState<Step>(initial ? steps[1] : 'service');
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const second = services.find((s) => s.id === secondId && s.id !== serviceId) ?? null;
  const chosenServices = service ? [service, ...(second ? [second] : [])] : [];
  const servicesName = chosenServices.map((s) => s.name_ar).join(' + ');
  const totalPrice = chosenServices.reduce((sum, s) => sum + s.price_ils, 0);
  const totalMinutes = chosenServices.reduce((sum, s) => sum + s.duration_min, 0);
  const barber = barbers.find((b) => b.id === barberId) ?? null;
  const secondKey = second?.id ?? null;
  // The account is part of the key: after signing in, the days are asked again, so «عندك موعد» is right.
  const account = known === undefined ? 'loading' : (known?.userId ?? 'guest');
  const slotsKey = serviceId && barberId ? `${serviceId}|${secondKey ?? ''}|${barberId}|${account}|${reloads}` : null;
  const current = slots && slots.key === slotsKey ? slots : null;
  const ready = current?.kind === 'ready' ? current : null;
  const chosenDay = ready?.days.find((d) => d.day === day) ?? null;

  const reload = () => setReloads((n) => n + 1);

  useEffect(() => {
    if (!serviceId || !barberId || account === 'loading') return;
    const key = `${serviceId}|${secondKey ?? ''}|${barberId}|${account}|${reloads}`;
    let live = true;
    getAvailability(serviceId, barberId, secondKey)
      .then((loaded) => {
        if (!live) return;
        if (!loaded) {
          setSlots({ key, kind: 'error' });
          return;
        }
        setSlots({ key, kind: 'ready', days: loaded, at: new Date() });
        // Keep the day and time when they're still free.
        setDay((cur) => {
          const still = loaded.find((d) => d.day === cur && !dayBlocked(d));
          return still ? still.day : (loaded.find((d) => !dayBlocked(d))?.day ?? null);
        });
        setSlot((cur) => (cur && loaded.some((d) => d.slots.includes(cur)) ? cur : null));
      })
      .catch(() => {
        if (live) setSlots({ key, kind: 'error' });
      });
    return () => {
      live = false;
    };
  }, [serviceId, secondKey, barberId, account, reloads]);

  // The review needs a time: when it is gone (taken meanwhile, or the days asked again after signing in), back to
  // the times.
  useEffect(() => {
    if (step === 'review' && !slot) setStep('time');
  }, [step, slot]);

  const at = steps.indexOf(step);
  const next = () => setStep(steps[Math.min(at + 1, steps.length - 1)]);
  const back = () => setStep(steps[Math.max(at - 1, 0)]);

  function clearError() {
    if (phase.kind === 'error') setPhase({ kind: 'idle' });
  }

  function chooseService(id: string) {
    setServiceId(id);
    if (id === secondId) setSecondId(null);
    setSlot(null);
    clearError();
  }

  function chooseSecond(id: string | null) {
    setSecondId(id);
    setSlot(null);
    clearError();
  }

  function chooseBarber(id: string) {
    setBarberId(id);
    setSlot(null);
    clearError();
  }

  function chooseDay(d: string) {
    setDay(d);
    setSlot(null);
    clearError();
  }

  function chooseSlot(iso: string) {
    setSlot(iso);
    clearError();
  }

  const openSignIn = () => router.push('/sign-in');

  async function submit() {
    if (phase.kind === 'sending' || !service || !barber || !slot) return;

    const trimmed = name.trim();
    const mobile = phone.valid ? phone.value : null;
    setNameError(!trimmed);
    setPhoneError(!mobile);
    if (!trimmed || !mobile) {
      setEditing(true);
      requestAnimationFrame(() => (!trimmed ? nameRef : phoneRef).current?.focus());
      return;
    }

    setPhase({ kind: 'sending' });
    const res = await createBooking({
      idempotencyKey: await bookingKey(`${service.id}|${second?.id ?? ''}|${barber.id}|${slot}`),
      serviceId: service.id,
      secondServiceId: second?.id ?? null,
      barberId: barber.id,
      startsAt: slot,
      name: trimmed,
      phone: mobile,
    });

    if (res.ok) {
      forgetBookingKey();
      setPhase({ kind: 'done', booking: res.booking });
      onBooked?.(res.booking);
      return;
    }

    if (res.error === 'invalid' && res.field) {
      if (res.field === 'name') setNameError(true);
      else setPhoneError(true);
      setEditing(true);
      setPhase({ kind: 'idle' });
      return;
    }
    const m = BOOKING_MESSAGES[res.error];
    if (m.reload) {
      setSlot(null);
      reload();
    }
    setPhase({ kind: 'error', message: m.text, signIn: m.signIn, contact: m.contact });
  }

  const margin = useScreenMargin();
  const [barHeight, setBarHeight] = useState<number>(layout.button + space[6]);

  if (phase.kind === 'done') {
    const b = phase.booking;
    const parts = b.parts ?? [b];
    const pending = b.status === 'pending';
    return (
      <View style={styles.root}>
        <NavBar title="احجز موعد" />
        <ScrollView contentContainerStyle={[styles.done, { paddingHorizontal: margin, paddingBottom: barHeight + layout.sectionGap }]}>
          <SuccessCheck />
          <Text variant="title" weight={700} align="center" accessibilityRole="header" accessibilityLiveRegion="polite">
            {pending ? 'وصل طلب موعدك' : 'تم تثبيت موعدك'}
          </Text>
          <View style={styles.fill}>
            <ListGroup>
              <ListRow title={parts.length > 1 ? 'رقما الحجز' : 'رقم الحجز'} value={parts.map((p) => p.code).join(' · ')} />
              <ListRow
                title={parts.length > 1 ? 'الخدمتين' : 'الخدمة'}
                subtitle={
                  parts.length > 1
                    ? parts.map((p) => `${p.service_name_ar} (${formatSlot(p.starts_at)})`).join('، بعدها ')
                    : b.service_name_ar
                }
              />
              <ListRow title="الحلاق" value={b.barber_name_ar} />
              <ListRow title="الموعد" subtitle={formatWhen(b.starts_at)} />
              <ListRow title="السعر" subtitle={`${formatPrice(parts.reduce((sum, p) => sum + p.price_ils, 0))}، يُدفع في الصالون`} />
            </ListGroup>
          </View>
          <Text variant="footnote" tone="muted" align="center">
            {pending
              ? `${BOOKING_STATUS.pending}: على حسابك وسم «تخلّف عن موعد»، فيؤكد الصالون مواعيدك الجديدة بنفسه. ستجد الحالة في حسابك.`
              : 'ستجد موعدك في حسابك، وتقدر تلغيه من هناك حتى ساعتين قبل الموعد.'}
          </Text>
          {afterBooking?.(b)}
          <Button title="مواعيدي" variant="plain" onPress={() => router.navigate('/account')} />
        </ScrollView>
        <BottomBar onHeight={setBarHeight}>
          <Button title="تم" block style={styles.grow} onPress={() => onDone?.()} />
        </BottomBar>
      </View>
    );
  }

  // The account's name and number, shown as text in «بياناتك» when both are there.
  const accountName = (known?.full_name ?? '').trim();
  const accountPhone = shownPhone(known?.phone);
  const showFields = editing || nameError || phoneError || !accountName || !accountPhone;
  const dayLabel = ready && chosenDay ? dayChip(chosenDay.day, ready.at) : null;
  const sending = phase.kind === 'sending';
  const titles: Record<Step, string> = { service: 'الخدمة', barber: 'الحلاق', time: 'اليوم والوقت', review: 'المراجعة' };
  const select = (fn: () => void) => () => {
    haptics.selection();
    fn();
  };

  return (
    <View style={styles.root}>
      <NavBar title={at === 0 ? 'احجز موعد' : titles[step]} back={at > 0 ? back : undefined} />
      <Progress value={(at + 1) / steps.length} />
      <ScrollView
        key={step}
        contentContainerStyle={[styles.content, { paddingHorizontal: margin, paddingBottom: barHeight + layout.sectionGap }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <Animated.View entering={FadeIn.duration(motion.normal).reduceMotion(ReduceMotion.System)} style={styles.stack}>
          {step === 'service' && (
            <>
              <Text variant="callout" tone="muted">
                اختر الخدمة والحلاق والوقت. التثبيت فوري، وتلغي من حسابك حتى ساعتين قبل الموعد.
              </Text>
              <ListGroup title="الخدمة">
                {services.map((s) => (
                  <ListRow
                    key={s.id}
                    title={s.name_ar}
                    subtitle={durationLabel(s.duration_min)}
                    value={formatPrice(s.price_ils)}
                    chevron={false}
                    haptic="selection"
                    trailing={<Tick on={s.id === serviceId} />}
                    onPress={() => chooseService(s.id)}
                    accessibilityLabel={`${s.name_ar}، ${durationLabel(s.duration_min)}، ${formatPrice(s.price_ils)}${s.id === serviceId ? '، مختارة' : ''}`}
                  />
                ))}
              </ListGroup>
              {service && services.length > 1 && (
                <ListGroup title="بدك خدمة ثانية بعدها؟" footer="اختياري، بنفس الموعد ومع نفس الحلاق">
                  <ListRow
                    title={`لا، بس ${service.name_ar}`}
                    chevron={false}
                    haptic="selection"
                    trailing={<Tick on={!second} />}
                    onPress={() => chooseSecond(null)}
                  />
                  {services
                    .filter((s) => s.id !== service.id)
                    .map((s) => (
                      <ListRow
                        key={s.id}
                        title={`+ ${s.name_ar}`}
                        value={formatPrice(s.price_ils)}
                        chevron={false}
                        haptic="selection"
                        trailing={<Tick on={s.id === second?.id} />}
                        onPress={() => chooseSecond(s.id)}
                      />
                    ))}
                </ListGroup>
              )}
            </>
          )}

          {step === 'barber' && (
            <ListGroup title="الحلاق">
              {barbers.map((b) => (
                <ListRow
                  key={b.id}
                  title={b.name_ar}
                  chevron={false}
                  haptic="selection"
                  trailing={<Tick on={b.id === barberId} />}
                  onPress={() => chooseBarber(b.id)}
                />
              ))}
            </ListGroup>
          )}

          {step === 'time' && service && barber && (
            <>
              {current?.kind === 'error' ? (
                <Notice action={{ label: 'أعد المحاولة', onPress: reload }}>تعذّر تحميل الأوقات.</Notice>
              ) : !ready ? (
                <TimesSkeleton />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -margin }}
                  contentContainerStyle={[styles.dayRow, { paddingHorizontal: margin }]}
                >
                  {ready.days.map((d) => {
                    const label = dayChip(d.day, ready.at);
                    const blocked = dayBlocked(d);
                    const disabled = dayDisabled(d);
                    const on = d.day === day;
                    return (
                      <PressableScale
                        key={d.day}
                        onPress={select(() => chooseDay(d.day))}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled }}
                        accessibilityLabel={`${label.name}، ${blocked ?? label.date}`}
                        style={[styles.day, on && styles.dayOn, blocked && styles.dayBlocked, blocked && on && styles.dayFullOn]}
                      >
                        <Text variant="callout" weight={600} align="center" tone={on && !blocked ? 'onAccent' : blocked ? 'muted' : 'ink'}>
                          {label.name}
                        </Text>
                        <Text variant="footnote" align="center" tabular tone={on && !blocked ? 'onAccent' : 'muted'}>
                          {blocked ?? label.date}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </ScrollView>
              )}

              {chosenDay &&
                (chosenDay.slots.length === 0 ? (
                  <View style={styles.noTimes}>
                    <Text variant="callout" tone="muted" align="center">
                      ما في أوقات متاحة بهاليوم.
                    </Text>
                  </View>
                ) : (
                  <>
                    {groupTimes(chosenDay.slots).map((g) => (
                      <View key={g.title} style={styles.group}>
                        <Text variant="footnote" weight={500} tone="muted" accessibilityRole="header" style={styles.groupTitle}>
                          {g.title}
                        </Text>
                        {rowsOf3(g.slots).map((row, i) => (
                          <View key={i} style={styles.timeRow}>
                            {row.map((iso, j) =>
                              iso ? (
                                <PressableScale
                                  key={iso}
                                  onPress={select(() => chooseSlot(iso))}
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
                    ))}
                    <Text variant="footnote" tone="muted">
                      {second
                        ? `${service.name_ar} وبعدها ${second.name_ar}: ${durationLabel(totalMinutes)} مع بعض. الأوقات المعروضة بتساع الخدمتين، ومتاحة الآن.`
                        : `${service.name_ar} تأخذ ${durationLabel(service.duration_min)}. الأوقات المعروضة متاحة الآن.`}
                    </Text>
                  </>
                ))}

              {phase.kind === 'error' && !slot && <Notice>{phase.message}</Notice>}

              {/* «ما لقيت وقت بناسبك؟»: a quiet row (many customers miss it, so it stays on this screen). */}
              <ListGroup icons>
                <ListRow
                  title="ما لقيت وقت بناسبك؟"
                  subtitle="احكي معنا على واتساب"
                  icon={<WhatsAppIcon size={18} color={colors.accentInk} />}
                  onPress={() => Linking.openURL(noTimeUrl(servicesName, chosenDay ? dayInWords(chosenDay.day) : undefined)).catch(() => {})}
                />
              </ListGroup>
            </>
          )}

          {step === 'review' && service && barber && slot && (
            <>
              <ListGroup title="موعدك">
                <ListRow title={second ? 'الخدمتين' : 'الخدمة'} subtitle={servicesName} />
                {!oneBarber && <ListRow title="الحلاق" value={barber.name_ar} />}
                <ListRow title="اليوم" value={chosenDay ? dayInWords(chosenDay.day) : (dayLabel?.name ?? '')} />
                <ListRow title="الوقت" value={formatSlot(slot)} />
                <ListRow title="المدة" value={durationLabel(totalMinutes)} />
                <ListRow title="المجموع" value={`${formatPrice(totalPrice)}، يُدفع في الصالون`} />
              </ListGroup>

              <View style={styles.group}>
                <Text variant="footnote" weight={500} tone="muted" accessibilityRole="header" style={styles.groupTitle}>
                  بياناتك
                </Text>
                {known === undefined ? (
                  <Skeleton height={layout.rowWithIcon} />
                ) : !signedIn ? (
                  <View style={styles.card}>
                    <Text variant="callout">الحجز يحتاج حساباً، حتى ترى موعدك وتلغيه إذا احتجت. سجّل الدخول وارجع لنفس الاختيار.</Text>
                  </View>
                ) : showFields ? (
                  <View style={[styles.card, styles.fields]}>
                    <TextField
                      ref={nameRef}
                      label="الاسم"
                      value={name}
                      onChangeText={(t) => {
                        setName(t);
                        if (nameError && t.trim()) setNameError(false);
                      }}
                      error={nameError ? 'اكتب اسمك ليُسجَّل الموعد باسمك' : null}
                      maxLength={80}
                      autoComplete="name"
                      textContentType="name"
                    />
                    <TextField label="رقم الجوال" error={phoneError ? PHONE_MESSAGES[phoneProblem(phone.value) ?? 'number'] : null}>
                      {/* key: the saved number fills the field once the profile arrives. */}
                      <PhoneField
                        key={known?.phone ?? ''}
                        ref={phoneRef}
                        defaultPhone={known?.phone}
                        onChange={(v) => {
                          setPhone(v);
                          if (phoneError) setPhoneError(false);
                        }}
                        invalid={phoneError}
                      />
                    </TextField>
                    <Text variant="footnote" tone="muted">
                      الاسم والجوال يُحفظان في حسابك لموعدك القادم.
                    </Text>
                  </View>
                ) : (
                  <ListGroup>
                    <ListRow
                      title={accountName}
                      subtitle={accountPhone ?? undefined}
                      chevron={false}
                      trailing={<Button title="تعديل" variant="plain" size="small" onPress={() => setEditing(true)} />}
                      accessibilityLabel={`${accountName}، ${accountPhone}، من حسابك`}
                    />
                  </ListGroup>
                )}
                {signedIn && !showFields && (
                  <Text variant="footnote" tone="muted" style={styles.groupTitle}>
                    من حسابك
                  </Text>
                )}
              </View>

              {phase.kind === 'error' && (
                <Notice action={phase.signIn ? { label: 'سجّل الدخول', onPress: openSignIn } : undefined} contact={phase.contact ? 'تواصل مع الصالون' : undefined}>
                  {phase.message}
                </Notice>
              )}
              <Text variant="footnote" tone="muted" align="center">
                بتقدر تلغي أونلاين لحد ساعتين قبل الموعد.
              </Text>
            </>
          )}
        </Animated.View>
      </ScrollView>

      {/* What is chosen so far, and the step's action. */}
      <BottomBar onHeight={setBarHeight}>
        <View style={styles.summary} accessible accessibilityLiveRegion="polite">
          <Text variant="footnote" tone="muted" numberOfLines={1}>
            {service ? [servicesName, !oneBarber && barber && step !== 'barber' ? barber.name_ar : null].filter(Boolean).join(' · ') : 'اختر خدمة'}
          </Text>
          <Text variant="headline" weight={700} tabular numberOfLines={1}>
            {[dayLabel && slot ? dayLabel.name : null, slot ? formatSlot(slot) : null, service ? formatPrice(totalPrice) : null]
              .filter(Boolean)
              .join(' · ') || ' '}
          </Text>
        </View>
        {step !== 'review' ? (
          <Button
            title="التالي"
            haptic="light"
            disabled={step === 'service' ? !service : step === 'barber' ? !barber : !slot}
            onPress={next}
          />
        ) : known === null ? (
          <Button title="سجّل الدخول للحجز" variant="book" onPress={openSignIn} />
        ) : (
          <Button
            title={sending ? 'جارٍ التأكيد…' : 'أكّد الحجز'}
            variant="book"
            haptic="success"
            loading={sending}
            disabled={!slot || known === undefined}
            onPress={submit}
          />
        )}
      </BottomBar>
    </View>
  );
}

/** A chosen row's check (iOS's selection mark); an empty space of the same size otherwise. */
function Tick({ on }: { on: boolean }) {
  return <View style={styles.tick}>{on && <Check size={20} color={colors.accentInk} strokeWidth={2.5} />}</View>;
}

/** The thin progress line under the bar: how far through the steps, moving on a spring. */
function Progress({ value }: { value: number }) {
  const width = useSharedValue(0);
  const fill = useAnimatedStyle(() => ({ width: withSpring(value * width.value, motion.spring) }), [value]);
  return (
    <View
      style={styles.progress}
      onLayout={(e) => (width.value = e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[styles.progressFill, fill]} />
    </View>
  );
}

/** While the days load: the strip and two rows of times, the same sizes. */
function TimesSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.dayRow}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} width={layout.button + space[6]} height={layout.button + space[4]} />
        ))}
      </View>
      {[0, 1].map((r) => (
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

/**
 * The free times in two groups, «الظهر» (until 5 pm in salon time) and «المساء» (from 5 pm, and past midnight), each in
 * its order. A group with no time is left out.
 */
function groupTimes(slots: string[]) {
  const evening = (iso: string) => {
    const m = salonMinutes(iso);
    return m >= 17 * 60 || m < 3 * 60;
  };
  return [
    { title: 'الظهر', slots: slots.filter((s) => !evening(s)) },
    { title: 'المساء', slots: slots.filter(evening) },
  ].filter((g) => g.slots.length > 0);
}

/** Times three to a row; the last row padded so every time keeps its column's width. */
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
  root: { flex: 1, backgroundColor: ui.background },
  content: { paddingTop: space[4] },
  stack: { gap: layout.sectionGap - space[2] },
  done: { alignItems: 'center', gap: space[4], paddingTop: layout.sectionGap },
  fill: { alignSelf: 'stretch' },
  grow: { flex: 1 },
  progress: { height: space[1] / 2 + 1, backgroundColor: ui.fill },
  progressFill: { height: '100%', backgroundColor: colors.accent, borderTopEndRadius: radius.pill, borderBottomEndRadius: radius.pill },
  tick: { width: space[5], height: space[5], alignItems: 'center', justifyContent: 'center' },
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
  // Closed, «عندك موعد» or full: dashed and sunk; a full day can still be opened.
  dayBlocked: { borderStyle: 'dashed', backgroundColor: ui.fill },
  dayFullOn: { borderStyle: 'solid', borderWidth: 2, borderColor: colors.accentInk, backgroundColor: ui.fill },
  group: { gap: space[2] },
  groupTitle: { paddingHorizontal: layout.cardPadding },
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
  card: { padding: layout.cardPadding, borderRadius: radius.md, borderWidth: hairline, borderColor: ui.separator, backgroundColor: ui.card },
  fields: { gap: space[1] },
  summary: { flex: 1, minWidth: 0 },
});
