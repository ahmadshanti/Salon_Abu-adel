import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { PhoneField, fieldInput, initialPhoneValue, type PhoneValue } from '../components/PhoneField';
import { FieldError } from '../components/TextField';
import { BrandMark } from '../components/brand/BrandMark';
import { WhatsAppIcon } from '../components/icons';
import { PriceTag } from '../components/products/PriceTag';
import { placeOrder } from '../lib/api';
import { cartStore, priceChanges, useCart, type CartLine, type PriceChange } from '../lib/cart-store';
import { getCartPrices, getMyProfile } from '../lib/data';
import { formatPrice, joinAnd } from '../lib/format';
import { PHONE_MESSAGES, phoneProblem } from '../lib/phone';
import { useSession } from '../lib/session';
import { colors, font, radius, space, TOUCH, type } from '../lib/theme';
import { buildOrderMessage, whatsappChatUrl, whatsappUrl } from '../lib/whatsapp';

/*
  «سلة الطلب», the website's OrderSheet (src/components/cart/OrderSheet.tsx): the lines with their steppers, the total,
  the name, the area and the phone (PhoneField's rules), then «أرسل الطلب على واتساب». The order goes through the
  website (POST /api/mobile/orders, the same body as /api/orders); the answer builds the same WhatsApp message
  (buildOrderMessage) and opens it. The prices are checked against the database's when the sheet opens and again
  before sending: a change is said, and the next tap sends. A signed-in customer's name, area and phone are filled in.
*/

type Phase =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'error'; message: string; contact?: boolean }
  | { kind: 'sent'; code: string; url: string; total?: { shown: number; final: number } };

type Prefill = { full_name: string | null; area: string | null; phone: string | null } | null;

const KEY_STORE = 'adli-checkout-key';

/**
 * One idempotency key per checkout attempt: the same cart reuses it (double tap, retry after a network error), a
 * changed cart gets a new one. Kept in AsyncStorage (the website: sessionStorage), so the app being closed mid-send
 * can't create a second order.
 */
async function checkoutKey(lines: CartLine[]) {
  const sig = lines.map((l) => `${l.id}:${l.qty}`).sort().join(',');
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

function forgetCheckoutKey() {
  AsyncStorage.removeItem(KEY_STORE).catch(() => {});
}

/**
 * «تغيّر سعر حملة أ من ₪ 70 إلى ₪ 100»: what the cart said and what it is now (a campaign started or ended since
 * the line was added). One sentence, the products joined with «و».
 */
const priceNote = (changes: PriceChange[]) =>
  `تغيّر سعر ${joinAnd(changes.map((c) => `${c.name} من ${formatPrice(c.from)} إلى ${formatPrice(c.to)}`))}. راجع المجموع وأرسل الطلب من جديد.`;

/**
 * The cart's prices against the database's now (cart_prices): lines that differ take the new price; the note naming
 * them, or null when nothing changed. A failed check changes nothing (place_order decides; its total is checked too).
 */
async function repriceCart(current: CartLine[]): Promise<string | null> {
  if (current.length === 0) return null;
  const prices = await getCartPrices(current.map((l) => l.id)).catch(() => null);
  if (!prices) return null;
  const changes = priceChanges(current, prices);
  if (changes.length === 0) return null;
  cartStore.reprice(prices);
  return priceNote(changes);
}

/** «طاقية أسود، مقاس L» */
const lineName = (l: CartLine | undefined) => l && (l.variant_name_ar ? `${l.name_ar} ${l.variant_name_ar}` : l.name_ar);

/** Under the name: the variant, then the volume; the unit price when there is neither. */
const lineMeta = (l: CartLine) =>
  [l.variant_name_ar, l.volume_ml ? `${l.volume_ml} مل` : null].filter(Boolean).join('، ') || formatPrice(l.price_ils);

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  // The signed-in customer's profile; guests get empty fields. undefined while it is read, so the fields are
  // created once, already filled (the website re-mounts its sheet for the same reason).
  const [prefill, setPrefill] = useState<Prefill | undefined>(undefined);

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setPrefill(null);
      return;
    }
    let live = true;
    getMyProfile(userId)
      .then((p) => live && setPrefill(p))
      .catch(() => live && setPrefill(null));
    return () => {
      live = false;
    };
  }, [loading, userId]);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space[8] }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.grip} />
        <View style={styles.head}>
          <AppText style={styles.title} accessibilityRole="header">
            سلة الطلب
          </AppText>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <AppText style={styles.closeText}>×</AppText>
          </Pressable>
        </View>
        {prefill === undefined ? null : <OrderSheet key={userId ?? 'guest'} prefill={prefill} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function OrderSheet({ prefill }: { prefill: Prefill }) {
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);
  const areaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { lines, total, setQty, clear } = useCart();
  const [name, setName] = useState(prefill?.full_name ?? '');
  const [area, setArea] = useState(prefill?.area ?? '');
  const [phone, setPhone] = useState<PhoneValue>(() => initialPhoneValue(prefill?.phone));
  const [nameError, setNameError] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  /** The prices changed since they were added: said once, then the next tap sends. */
  const [changedNote, setChangedNote] = useState<string | null>(null);

  /** The prices now (repriceCart); true when something changed, and the note says what. */
  async function checkPrices(current: CartLine[]): Promise<boolean> {
    const note = await repriceCart(current);
    if (note) setChangedNote(note);
    return note !== null;
  }

  // When the sheet opens: the cart's prices against the database's now, so a change shows before anything is typed.
  useEffect(() => {
    let live = true;
    repriceCart(cartStore.getSnapshot()).then((note) => {
      if (live && note) setChangedNote(note);
    });
    return () => {
      live = false;
    };
  }, []);

  const blocked = lines.filter((l) => unavailable.has(l.id));
  const sending = phase.kind === 'sending';

  function changeQty(line: CartLine, qty: number) {
    setQty(line.id, qty);
    if (phase.kind === 'error') setPhase({ kind: 'idle' });
  }

  async function submit() {
    if (sending || blocked.length > 0 || lines.length === 0) return;

    const trimmed = name.trim();
    const phoneOk = !phone.empty && phone.valid;
    setNameError(!trimmed);
    setPhoneError(!phoneOk);
    if (!trimmed) return nameRef.current?.focus();
    if (!phoneOk) return phoneRef.current?.focus();

    setPhase({ kind: 'sending' });
    // The prices once more before sending: a change is shown and the next tap sends (never a silent new total).
    if (await checkPrices(lines)) {
      setPhase({ kind: 'idle' });
      return;
    }
    setChangedNote(null);

    const res = await placeOrder({
      idempotencyKey: await checkoutKey(lines),
      name: trimmed,
      area: area.trim(),
      phone: phone.value,
      items: lines.map((l) => ({ variantId: l.id, qty: l.qty })),
    });

    if (res.ok) {
      const order = res.order;
      const url = whatsappUrl(buildOrderMessage(order, trimmed, area));
      forgetCheckoutKey();
      clear();
      setUnavailable(new Set());
      // A price changed between the check and the order (a campaign's end at that very moment): the order is placed
      // at the database's price; say the total before WhatsApp opens instead of opening it at once.
      if (order.total_ils !== total) {
        setPhase({ kind: 'sent', code: order.code, url, total: { shown: total, final: order.total_ils } });
        return;
      }
      setPhase({ kind: 'sent', code: order.code, url });
      Linking.openURL(url).catch(() => {});
      return;
    }

    switch (res.error) {
      case 'unavailable': {
        setUnavailable(new Set(res.products.map((p) => p.id)));
        const names = res.products.map((p) => p.name_ar ?? lineName(lines.find((l) => l.id === p.id)) ?? 'منتج');
        setPhase({ kind: 'error', message: `نفدت كمية ${joinAnd(names)}، احذفه من السلة لتكمل الطلب.` });
        break;
      }
      case 'rate_limited':
        setPhase({ kind: 'error', message: 'أرسلت طلبات كثيرة خلال دقيقة. انتظر دقيقة ثم أرسل الطلب من جديد.' });
        break;
      case 'blocked':
        setPhase({ kind: 'error', message: 'لا يمكن الطلب من حسابك الآن.', contact: true });
        break;
      case 'invalid':
        if (res.field === 'name') {
          setNameError(true);
          nameRef.current?.focus();
          setPhase({ kind: 'idle' });
        } else if (res.field === 'phone') {
          setPhoneError(true);
          setPhase({ kind: 'idle' });
        } else {
          setPhase({ kind: 'error', message: 'في السلة شيء غير صحيح. احذف المنتجات وأضفها من جديد ثم أرسل الطلب.' });
        }
        break;
      case 'sign_in':
        // The app's own words (the website's order sheet never has a stale session), as the booking's sign_in says it.
        setPhase({ kind: 'error', message: 'انتهت جلستك. سجّل الدخول من جديد لإرسال الطلب.' });
        break;
      case 'network':
        setPhase({ kind: 'error', message: 'لا يوجد اتصال بالإنترنت. تأكد من الاتصال ثم أرسل الطلب من جديد.' });
        break;
      default:
        setPhase({ kind: 'error', message: 'تعذّر إرسال الطلب الآن. حاول مرة أخرى بعد قليل.' });
    }
  }

  if (phase.kind === 'sent') {
    return (
      <View style={styles.center} accessibilityLiveRegion="polite">
        <AppText style={[type.body, styles.centerText]}>أُرسل الطلب رقم {phase.code}.</AppText>
        {phase.total ? (
          <AppText style={styles.error} accessibilityRole="alert">
            {`تغيّر السعر قبل الإرسال: المجموع ${formatPrice(phase.total.final)} بدل ${formatPrice(phase.total.shown)}. افتح واتساب لإرسال الرسالة، أو تواصل مع الصالون إذا ما بدك تكمل.`}
          </AppText>
        ) : (
          <AppText style={styles.note}>إذا لم يُفتح واتساب تلقائياً، افتحه من هنا لإرسال الرسالة.</AppText>
        )}
        <Button
          variant="whatsapp"
          block
          icon={<WhatsAppIcon color={colors.onWhatsapp} />}
          onPress={() => Linking.openURL(phase.url).catch(() => {})}
        >
          افتح واتساب
        </Button>
      </View>
    );
  }

  if (lines.length === 0) {
    return (
      <View style={styles.center}>
        <BrandMark kind="bottle" color={colors.lineStrong} height={48} />
        <AppText style={[type.body, styles.centerText]}>سلتك فارغة. اختر من الرف، ثم أرسل الطلب على واتساب.</AppText>
        <Button
          variant="ghost"
          onPress={() => {
            router.back();
            router.navigate('/products');
          }}
        >
          تصفّح المنتجات
        </Button>
      </View>
    );
  }

  // Lines that ran out and were removed no longer block sending.
  const stillBlocked = blocked.length > 0;

  return (
    <View>
      <View>
        {lines.map((l) => {
          const out = unavailable.has(l.id);
          const full = lineName(l);
          return (
            <View key={l.id} style={styles.line}>
              <View style={styles.lineName}>
                <AppText style={[styles.name, out && styles.nameOut]}>{l.name_ar}</AppText>
                <AppText style={[styles.meta, out && styles.metaOut]}>
                  {out ? 'نفدت الكمية، احذفه من السلة' : lineMeta(l)}
                </AppText>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => changeQty(l, l.qty + 1)}
                  disabled={out || l.qty >= 20}
                  accessibilityRole="button"
                  accessibilityLabel={`زيادة ${full}`}
                  accessibilityState={{ disabled: out || l.qty >= 20 }}
                  style={[styles.step, (out || l.qty >= 20) && styles.stepDisabled]}
                >
                  <AppText style={styles.stepText}>+</AppText>
                </Pressable>
                <AppText style={styles.qty} accessibilityLabel={`الكمية ${l.qty}`}>
                  {l.qty}
                </AppText>
                <Pressable
                  onPress={() => changeQty(l, out ? 0 : l.qty - 1)}
                  accessibilityRole="button"
                  accessibilityLabel={l.qty === 1 ? `احذف ${full}` : `إنقاص ${full}`}
                  style={styles.step}
                >
                  <AppText style={styles.stepText}>−</AppText>
                </Pressable>
              </View>
              <PriceTag
                variant="line"
                struck={out}
                price={l.price_ils * l.qty}
                compareAt={l.compare_at_ils ? l.compare_at_ils * l.qty : null}
              />
            </View>
          );
        })}
      </View>

      <View style={styles.total}>
        <AppText style={styles.totalLabel}>المجموع</AppText>
        <AppText style={type.price}>{formatPrice(total)}</AppText>
      </View>

      <View style={styles.field}>
        <AppText style={styles.label}>الاسم</AppText>
        <TextInput
          ref={nameRef}
          style={[fieldInput.input, styles.textInput, nameError && fieldInput.invalid]}
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (nameError && t.trim()) setNameError(false);
          }}
          maxLength={80}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => areaRef.current?.focus()}
          accessibilityLabel="الاسم"
        />
        {nameError && <FieldError>اكتب اسمك ليصل الطلب باسمك</FieldError>}
      </View>
      <View style={styles.field}>
        <AppText style={styles.label}>المنطقة (اختياري)</AppText>
        <TextInput
          ref={areaRef}
          style={[fieldInput.input, styles.textInput]}
          value={area}
          onChangeText={setArea}
          maxLength={80}
          placeholder="مثلاً: رفيديا"
          placeholderTextColor={colors.inkMuted}
          textContentType="addressCity"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          accessibilityLabel="المنطقة (اختياري)"
        />
      </View>
      <View style={styles.field}>
        <AppText style={styles.label}>رقم الجوال</AppText>
        <PhoneField
          ref={phoneRef}
          defaultPhone={prefill?.phone}
          onChange={(v) => {
            setPhone(v);
            if (phoneError) setPhoneError(false);
          }}
          invalid={phoneError}
        />
        {phoneError && <FieldError>{PHONE_MESSAGES[phoneProblem(phone.value) ?? 'number']}</FieldError>}
      </View>

      {changedNote && phase.kind !== 'error' && (
        <AppText style={styles.error} accessibilityRole="alert">
          {changedNote}
        </AppText>
      )}

      {phase.kind === 'error' && (
        <AppText style={styles.error} accessibilityRole="alert">
          {phase.message}
          {phase.contact && (
            <>
              {' '}
              <AppText style={styles.link} onPress={() => Linking.openURL(whatsappChatUrl()).catch(() => {})} accessibilityRole="link">
                تواصل مع الصالون
              </AppText>
            </>
          )}
        </AppText>
      )}

      <Button
        variant="whatsapp"
        block
        disabled={sending || stillBlocked}
        icon={<WhatsAppIcon color={colors.onWhatsapp} />}
        onPress={submit}
      >
        {sending ? 'جارٍ تجهيز الطلب…' : 'أرسل الطلب على واتساب'}
      </Button>
      <AppText style={styles.note}>سيُفتح واتساب برسالة جاهزة، والدفع عند الاستلام.</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  sheet: { paddingHorizontal: space[6], paddingTop: space[4] },
  grip: { width: 40, height: 4, borderRadius: radius.pill, backgroundColor: colors.lineStrong, alignSelf: 'center', marginBottom: space[4] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[4], marginBottom: space[4] },
  title: { ...font(600), fontSize: 24, lineHeight: 24 * 1.5 },
  close: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  closePressed: { backgroundColor: colors.surfaceSunk },
  closeText: { fontSize: 28, lineHeight: 32, color: colors.inkMuted, textAlign: 'center' },
  center: { alignItems: 'center', gap: space[4], paddingVertical: space[8] },
  centerText: { textAlign: 'center' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    paddingVertical: space[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  lineName: { flex: 1 },
  name: { ...font(500), fontSize: 15, lineHeight: 22 },
  nameOut: { color: colors.inkMuted },
  meta: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  metaOut: { color: colors.oud },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.hair,
  },
  step: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  stepDisabled: { opacity: 0.35 },
  stepText: { fontSize: 18, lineHeight: 22, textAlign: 'center' },
  qty: { minWidth: 24, fontSize: 14, textAlign: 'center', fontVariant: ['tabular-nums'] },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: space[4] },
  totalLabel: { fontSize: 15, color: colors.inkMuted },
  field: { gap: space[1], marginBottom: space[3] },
  label: { ...font(500), fontSize: 14, lineHeight: 21 },
  textInput: { textAlign: 'right', writingDirection: 'rtl' },
  error: {
    marginBottom: space[3],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.oud,
    borderRadius: radius.hair,
    backgroundColor: colors.surfaceSunk,
    fontSize: 14,
    lineHeight: 14 * 1.6,
  },
  link: { color: colors.accentInk, textDecorationLine: 'underline', fontSize: 14 },
  note: { fontSize: 13, lineHeight: 19, color: colors.inkMuted, textAlign: 'center', marginTop: space[3] },
});
