import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import { BOOKING_MESSAGES, createBooking } from '../../lib/api';
import { BOOKING_STATUS, dayChip, dayInWords, formatSlot, formatWhen, type AvailabilityDay, type PlacedBooking } from '../../lib/bookings';
import { getAvailability } from '../../lib/data';
import { formatPrice } from '../../lib/format';
import { PHONE_MESSAGES, localForm, nationalMobile, parseMobile, phoneProblem } from '../../lib/phone';
import { colors, font, radius, shadowPanel, space, type } from '../../lib/theme';
import { noTimeUrl } from '../../lib/whatsapp';
import { Alert } from '../Alert';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { PhoneField, initialPhoneValue, type PhoneValue } from '../PhoneField';
import { TextField } from '../TextField';
import { WhatsAppIcon } from '../icons';

/*
  The website's BookingFlow (src/components/booking/BookingFlow.tsx) for the app, the same steps, rules and words:
  service (and an optional second one, the same barber, right after) → barber (hidden and chosen when there is one) →
  day → time (three columns, free times from booking_availability, never cached) → «بياناتك» (the account's name and
  number as text with «من حسابك» and «تعديل», the fields when either is missing or refused), with «بتقدر تلغي أونلاين
  لحد ساعتين قبل الموعد». The bar at the bottom: the choice and the red «أكّد الحجز».
  Signed out, everything can be browsed; the bar says «سجّل الدخول للحجز» and opens the sign-in sheet over this
  screen, so the choice is still here when it closes (the website carries it in ?service=&barber=&at=).
  The booking is created only through the website (POST /api/mobile/bookings), one idempotency key per choice.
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

type Step = 'barber' | 'day' | 'details';

export function BookingFlow({
  services,
  barbers,
  known,
  header,
  bottomInset,
  onBooked,
}: {
  services: Service[];
  barbers: Barber[];
  /** undefined while the session (and the profile) are read. */
  known: Known | undefined;
  header: ReactNode;
  bottomInset: number;
  /** Called once a booking is made (the screen starts a new flow when the tab is left). */
  onBooked?: () => void;
}) {
  const signedIn = Boolean(known);
  const [serviceId, setServiceId] = useState<string | null>(null);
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

  // Bringing the next step up after a tap: each step's place in the scroll, and the step waiting to be shown.
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<Step, number>());
  const bringUp = useRef<Step | null>(null);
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

  function scrollTo(step: Step) {
    const y = places.current.get(step);
    if (y === undefined) return false;
    scroller.current?.scrollTo({ y: Math.max(0, y - space[4]), animated: true });
    return true;
  }

  // The day step waits for its answer (times or «أعد المحاولة»), so the screen lands on what to choose next.
  const dayAnswered = current !== null;
  useEffect(() => {
    const target = bringUp.current;
    if (!target || (target === 'day' && !dayAnswered)) return;
    if (scrollTo(target)) bringUp.current = null;
  }, [serviceId, barberId, dayAnswered, slot]);

  /** A step's place, measured; if it is the one waiting to be brought up, bring it up now. */
  const placed = (step: Step) => (e: LayoutChangeEvent) => {
    places.current.set(step, e.nativeEvent.layout.y);
    if (bringUp.current === step && (step !== 'day' || dayAnswered)) {
      bringUp.current = null;
      scrollTo(step);
    }
  };

  function clearError() {
    if (phase.kind === 'error') setPhase({ kind: 'idle' });
  }

  function chooseService(id: string) {
    if (id !== serviceId) bringUp.current = barberId ? 'day' : 'barber';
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
    if (id !== barberId) bringUp.current = 'day';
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
    // The details are below the times: bring them up once a time is chosen.
    bringUp.current = 'details';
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
      bringUp.current = 'details';
      scrollTo('details');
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
      onBooked?.();
      scroller.current?.scrollTo({ y: 0, animated: false });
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

  if (phase.kind === 'done') {
    const b = phase.booking;
    const parts = b.parts ?? [b];
    const pending = b.status === 'pending';
    return (
      <ScrollView ref={scroller} style={styles.root} contentContainerStyle={styles.content}>
        {header}
        <View style={styles.done} accessibilityLiveRegion="polite">
          <AppText style={type.title} accessibilityRole="header">
            {pending ? 'وصل طلب موعدك' : 'تم تثبيت موعدك'}
          </AppText>
          <View style={styles.summary}>
            <SummaryRow label={parts.length > 1 ? 'رقما الحجز' : 'رقم الحجز'} value={parts.map((p) => p.code).join(' · ')} ltr />
            <SummaryRow
              label={parts.length > 1 ? 'الخدمتين' : 'الخدمة'}
              value={
                parts.length > 1
                  ? parts.map((p) => `${p.service_name_ar} (${formatSlot(p.starts_at)})`).join('، بعدها ')
                  : b.service_name_ar
              }
            />
            <SummaryRow label="الحلاق" value={b.barber_name_ar} />
            <SummaryRow label="الموعد" value={formatWhen(b.starts_at)} />
            <SummaryRow label="السعر" value={`${formatPrice(parts.reduce((sum, p) => sum + p.price_ils, 0))}، يُدفع في الصالون`} />
          </View>
          <AppText style={styles.note}>
            {pending
              ? `${BOOKING_STATUS.pending}: على حسابك وسم «تخلّف عن موعد»، فيؤكد الصالون مواعيدك الجديدة بنفسه. ستجد الحالة في حسابك.`
              : 'ستجد موعدك في حسابك، وتقدر تلغيه من هناك حتى ساعتين قبل الموعد.'}
          </AppText>
          <Button variant="book" block onPress={() => router.navigate('/account')}>
            مواعيدي
          </Button>
        </View>
      </ScrollView>
    );
  }

  // The account's name and number, shown as text in «بياناتك» when both are there.
  const accountName = (known?.full_name ?? '').trim();
  const accountPhone = shownPhone(known?.phone);
  const showFields = editing || nameError || phoneError || !accountName || !accountPhone;
  // Step numbers follow what is shown: «الحلاق» only with more than one barber.
  const no = { service: 1, barber: 2, day: oneBarber ? 2 : 3, time: oneBarber ? 3 : 4, details: oneBarber ? 4 : 5 };
  const dayLabel = ready && chosenDay ? dayChip(chosenDay.day, ready.at) : null;
  const sending = phase.kind === 'sending';

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroller}
        style={styles.root}
        contentContainerStyle={[styles.content, service && { paddingBottom: space[24] + space[8] }]}
        keyboardShouldPersistTaps="handled"
      >
        {header}

        <View style={styles.step}>
          <StepTitle no={no.service} title="الخدمة" />
          <View style={styles.options} accessibilityRole="radiogroup">
            {services.map((s) => {
              const on = s.id === serviceId;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => chooseService(s.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.option, on && styles.optionOn]}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                  <View style={styles.optionName}>
                    <AppText style={styles.optionTitle}>{s.name_ar}</AppText>
                    <AppText style={styles.optionSmall}>{durationLabel(s.duration_min)}</AppText>
                  </View>
                  <AppText style={styles.optionPrice}>{formatPrice(s.price_ils)}</AppText>
                </Pressable>
              );
            })}
          </View>
          {service && services.length > 1 && (
            <View style={styles.second}>
              <View>
                <AppText style={styles.secondTitle}>بدك خدمة ثانية بعدها؟</AppText>
                <AppText style={styles.optionSmall}>اختياري، بنفس الموعد ومع نفس الحلاق</AppText>
              </View>
              <View style={styles.chips}>
                <Chip label={`لا، بس ${service.name_ar}`} on={!second} onPress={() => chooseSecond(null)} />
                {services
                  .filter((s) => s.id !== service.id)
                  .map((s) => (
                    <Chip
                      key={s.id}
                      label={`+ ${s.name_ar} · ${formatPrice(s.price_ils)}`}
                      on={s.id === second?.id}
                      onPress={() => chooseSecond(s.id)}
                    />
                  ))}
              </View>
            </View>
          )}
        </View>

        {service && !oneBarber && (
          <View style={styles.step} onLayout={placed('barber')}>
            <StepTitle no={no.barber} title="الحلاق" />
            <View style={styles.chips}>
              {barbers.map((b) => (
                <Chip key={b.id} label={b.name_ar} on={b.id === barberId} onPress={() => chooseBarber(b.id)} />
              ))}
            </View>
          </View>
        )}

        {service && barber && (
          <View style={styles.step} onLayout={placed('day')}>
            <StepTitle no={no.day} title="اليوم" />
            {current?.kind === 'error' ? (
              <Alert action={{ label: 'أعد المحاولة', onPress: reload }}>تعذّر تحميل الأوقات.</Alert>
            ) : !ready ? (
              <AppText style={styles.hint}>جارٍ تحميل الأيام…</AppText>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayStrip} contentContainerStyle={styles.dayRow}>
                {ready.days.map((d) => {
                  const label = dayChip(d.day, ready.at);
                  const blocked = dayBlocked(d);
                  const disabled = dayDisabled(d);
                  const on = d.day === day;
                  return (
                    <Pressable
                      key={d.day}
                      onPress={() => chooseDay(d.day)}
                      disabled={disabled}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on, disabled }}
                      accessibilityLabel={`${label.name}، ${blocked ?? label.date}`}
                      style={[
                        styles.day,
                        on && styles.dayOn,
                        blocked && styles.dayBlocked,
                        blocked && !disabled && styles.dayFull,
                        blocked && on && styles.dayFullOn,
                      ]}
                    >
                      <AppText style={[styles.dayName, on && !blocked && styles.dayTextOn, blocked && !on && styles.dayMuted]}>
                        {label.name}
                      </AppText>
                      <AppText style={[styles.dayDate, on && !blocked && styles.dayTextOn, blocked && !on && styles.dayMuted]}>
                        {blocked ?? label.date}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        {service && barber && chosenDay && (
          <View style={styles.step}>
            <StepTitle
              no={no.time}
              title="الوقت"
              when={dayLabel ? `${dayLabel.name}، ${dayInWords(chosenDay.day)}` : undefined}
            />
            {chosenDay.slots.length === 0 ? (
              <AppText style={styles.noTimes}>ما في أوقات متاحة بهاليوم.</AppText>
            ) : (
              <>
                <View style={styles.times}>
                  {rowsOf3(chosenDay.slots).map((row, i) => (
                    <View key={i} style={styles.timeRow}>
                      {row.map((iso, j) =>
                        iso ? (
                          <Pressable
                            key={iso}
                            onPress={() => chooseSlot(iso)}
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
                <AppText style={styles.hint}>
                  {second
                    ? `${service.name_ar} وبعدها ${second.name_ar}: ${durationLabel(totalMinutes)} مع بعض. الأوقات المعروضة بتساع الخدمتين، ومتاحة الآن.`
                    : `${service.name_ar} تأخذ ${durationLabel(service.duration_min)}. الأوقات المعروضة متاحة الآن.`}
                </AppText>
              </>
            )}
            {/* «ما لقيت وقت بناسبك؟»: made to be seen (many customers miss it). */}
            <View style={styles.contact}>
              <AppText style={styles.contactText}>ما لقيت وقت بناسبك؟</AppText>
              <Button
                variant="whatsapp"
                block
                icon={<WhatsAppIcon color={colors.onWhatsapp} />}
                onPress={() => Linking.openURL(noTimeUrl(servicesName, dayInWords(chosenDay.day))).catch(() => {})}
              >
                احكي معنا على واتساب
              </Button>
            </View>
          </View>
        )}

        {service && barber && slot && (
          <View style={styles.step} onLayout={placed('details')}>
            <StepTitle no={no.details} title="بياناتك" />
            {known === undefined ? null : !signedIn ? (
              <AppText style={styles.signIn}>
                الحجز يحتاج حساباً، حتى ترى موعدك وتلغيه إذا احتجت. سجّل الدخول وارجع لنفس الاختيار.
              </AppText>
            ) : (
              <View>
                {showFields ? (
                  <>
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
                    <AppText style={styles.note}>الاسم والجوال يُحفظان في حسابك لموعدك القادم.</AppText>
                  </>
                ) : (
                  <View style={styles.who}>
                    <View style={styles.whoText}>
                      <AppText style={styles.whoName}>{accountName}</AppText>
                      <AppText style={styles.whoPhone}>{accountPhone}</AppText>
                    </View>
                    <AppText style={styles.whoFrom}>من حسابك</AppText>
                    <Pressable onPress={() => setEditing(true)} accessibilityRole="button" style={styles.inlineButton}>
                      <AppText style={styles.inlineText}>تعديل</AppText>
                    </Pressable>
                  </View>
                )}

                {phase.kind === 'error' && (
                  <View style={styles.errorGap}>
                    <Alert
                      action={phase.signIn ? { label: 'سجّل الدخول', onPress: openSignIn } : undefined}
                      contact={phase.contact ? 'تواصل مع الصالون' : undefined}
                    >
                      {phase.message}
                    </Alert>
                  </View>
                )}
              </View>
            )}
            <AppText style={styles.note}>بتقدر تلغي أونلاين لحد ساعتين قبل الموعد.</AppText>
          </View>
        )}

        {phase.kind === 'error' && !slot && <Alert>{phase.message}</Alert>}
      </ScrollView>

      {/* The bar at the bottom: what is chosen so far and «أكّد الحجز». */}
      {service && (
        <View style={[styles.bar, { paddingBottom: space[3] + bottomInset }]}>
          <View style={styles.barSummary}>
            <AppText style={styles.barText} numberOfLines={2}>
              {[servicesName, dayLabel?.name].filter(Boolean).join(' · ')}
            </AppText>
            <AppText style={styles.barStrong}>
              {slot ? `${formatSlot(slot)} · ${formatPrice(totalPrice)}` : formatPrice(totalPrice)}
            </AppText>
          </View>
          {known === null ? (
            <Button variant="book" onPress={openSignIn}>
              سجّل الدخول للحجز
            </Button>
          ) : (
            <Button variant="book" disabled={!slot || known === undefined || sending} onPress={submit}>
              {sending ? 'جارٍ التأكيد…' : 'أكّد الحجز'}
            </Button>
          )}
        </View>
      )}
    </View>
  );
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

function StepTitle({ no, title, when }: { no: number; title: string; when?: string }) {
  return (
    <View style={styles.stepTitle} accessible accessibilityRole="header" accessibilityLabel={`${no}. ${title}${when ? `، ${when}` : ''}`}>
      <View style={styles.stepNo}>
        <AppText style={styles.stepNoText}>{no}</AppText>
      </View>
      <AppText style={styles.stepTitleText}>{title}</AppText>
      {when && <AppText style={styles.stepWhen}>{when}</AppText>}
    </View>
  );
}

function SummaryRow({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <AppText style={styles.dt}>{label}</AppText>
      <AppText style={[styles.dd, ltr && styles.ltr]}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  content: { paddingHorizontal: space[4], paddingBottom: space[24], gap: space[8] },
  step: { gap: space[3] },
  stepTitle: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[3] },
  stepNo: {
    width: 28,
    height: 28,
    borderWidth: 1,
    borderColor: colors.accentInk,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNoText: { ...font(600), fontSize: 14, lineHeight: 18, color: colors.accentInk, textAlign: 'center' },
  stepTitleText: { ...font(700), fontSize: 20, lineHeight: 20 * 1.35 },
  stepWhen: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  hint: { fontSize: 14, lineHeight: 21, color: colors.inkMuted },
  options: { gap: space[2] },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: 56,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  // Chosen: the green edge (2px, as the website's 1px border + 1px inset) and a faint green ground.
  optionOn: {
    borderWidth: 2,
    borderColor: colors.accentInk,
    backgroundColor: colors.accentWash,
    paddingVertical: space[3] - 1,
    paddingHorizontal: space[4] - 1,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.inkMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.accent, borderWidth: 2 },
  radioDot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.accent },
  optionName: { flex: 1 },
  optionTitle: { ...font(500), fontSize: 16, lineHeight: 24 },
  optionSmall: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  optionPrice: { ...font(600), fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  second: { gap: space[2], marginTop: space[3], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.line },
  secondTitle: { ...font(600), fontSize: 15, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  dayStrip: { marginHorizontal: -space[4] },
  dayRow: { gap: space[2], paddingVertical: space[1], paddingHorizontal: space[4] },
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
  // A full day can be chosen: its dashed edge is clearer than a closed day's.
  dayFull: { borderColor: colors.lineStrong, backgroundColor: colors.surfaceSunk },
  // Chosen, a full day's edge turns green, never filled.
  dayFullOn: { borderStyle: 'solid', borderColor: colors.accentInk, backgroundColor: colors.surfaceSunk },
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
  contact: {
    gap: space[3],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.accentInk,
    borderRadius: radius.md,
    backgroundColor: colors.accentWashStrong,
  },
  contactText: { ...font(700), fontSize: 18, lineHeight: 27 },
  signIn: { fontSize: 15, lineHeight: 15 * 1.7 },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
  },
  whoText: { flex: 1, minWidth: 0 },
  whoName: { ...font(600), fontSize: 16, lineHeight: 24 },
  whoPhone: { fontSize: 14, lineHeight: 21, color: colors.inkMuted, writingDirection: 'ltr', fontVariant: ['tabular-nums'] },
  whoFrom: { fontSize: 13, color: colors.inkMuted },
  inlineButton: { minHeight: 44, justifyContent: 'center' },
  inlineText: { ...font(500), color: colors.accentInk, textDecorationLine: 'underline' },
  errorGap: { marginTop: space[3] },
  note: { marginTop: space[3], fontSize: 13, lineHeight: 19, color: colors.inkMuted, textAlign: 'center' },
  bar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingTop: space[3],
    paddingHorizontal: space[4],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.ground,
    ...shadowPanel,
  },
  barSummary: { flex: 1, minWidth: 0 },
  barText: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  barStrong: { ...font(700), fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
  done: { gap: space[4] },
  summary: { borderTopWidth: 1, borderTopColor: colors.line },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space[4],
    paddingVertical: space[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dt: { fontSize: 15, color: colors.inkMuted },
  dd: { ...font(500), flexShrink: 1, textAlign: 'left' },
  ltr: { writingDirection: 'ltr' },
});
