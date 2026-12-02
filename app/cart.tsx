import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { CircleCheck, Minus, Plus, X } from 'lucide-react-native';
import { Fragment, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhoneField, fieldInput, initialPhoneValue, type PhoneValue } from '../components/PhoneField';
import { FieldError } from '../components/TextField';
import { BrandMark } from '../components/brand/BrandMark';
import { SwipeToRemove } from '../components/cart/SwipeToRemove';
import { WhatsAppIcon } from '../components/icons';
import { BottomBar } from '../components/ui/BottomBar';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PressableScale } from '../components/ui/PressableScale';
import { useScreenMargin } from '../components/ui/Screen';
import { Text } from '../components/ui/Text';
import { placeOrder } from '../lib/api';
import { cartStore, MAX_QTY, priceChanges, useCart, type CartLine, type PriceChange } from '../lib/cart-store';
import { getCartPrices, getMyProfile } from '../lib/data';
import { formatPrice, joinAnd, productImageSrc } from '../lib/format';
import { haptics } from '../lib/haptics';
import { PHONE_MESSAGES, phoneProblem } from '../lib/phone';
import { useSession } from '../lib/session';
import { colors, hairline, layout, radius, space, TOUCH, ui } from '../lib/theme';
import { buildOrderMessage, whatsappChatUrl, whatsappUrl } from '../lib/whatsapp';

/*
  «سلة الطلب», the website's OrderSheet (src/components/cart/OrderSheet.tsx): the lines with their steppers, the total,
  the name, the area and the phone (PhoneField's rules), then «أرسل الطلب على واتساب». The order goes through the
  website (POST /api/mobile/orders, the same body as /api/orders); the answer builds the same WhatsApp message
  (buildOrderMessage) and opens it. The prices are checked against the database's when the sheet opens and again
  before sending: a change is said, and the next tap sends. A signed-in customer's name, area and phone are filled in.

  The look (design pass D4): a full-height sheet. The lines as a grouped list, each with its photo, a stepper and its
  total, removed by a swipe (SwipeToRemove) or by «−» at one; then the name, area and phone; the total and «أرسل
  الطلب على واتساب» stay in the bottom bar (it goes down behind the keyboard while a field is typed in, then comes
  back). Empty: the seal and «تصفّح المنتجات». The order's logic is the same as before the redesign.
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
    <View style={[styles.root, Platform.OS !== 'ios' && { paddingTop: insets.top }]}>
      <SheetHead />
      {prefill === undefined ? null : <OrderSheet key={userId ?? 'guest'} prefill={prefill} />}
    </View>
  );
}

/** The sheet's head: the title and ×. */
function SheetHead() {
  const margin = useScreenMargin();
  return (
    <View style={[styles.head, { paddingHorizontal: margin }]}>
      <Text variant="title" weight={700} accessibilityRole="header" style={styles.headTitle}>
        سلة الطلب
      </Text>
      <PressableScale onPress={() => router.back()} haptic="light" accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
        <View style={styles.closeDisc}>
          <X size={16} color={colors.inkMuted} strokeWidth={2.5} />
        </View>
      </PressableScale>
    </View>
  );
}

function OrderSheet({ prefill }: { prefill: Prefill }) {
  const margin = useScreenMargin();
  const [barHeight, setBarHeight] = useState(layout.button * 2);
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
      haptics.success();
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
      <>
        <ScrollView contentContainerStyle={[styles.done, { paddingHorizontal: margin, paddingBottom: barHeight + space[6] }]}>
          <CircleCheck size={56} color={colors.accentInk} strokeWidth={1.5} />
          <Text variant="title" weight={700} align="center" accessibilityLiveRegion="polite">
            أُرسل الطلب رقم {phase.code}
          </Text>
          {phase.total ? (
            <Notice>
              {`تغيّر السعر قبل الإرسال: المجموع ${formatPrice(phase.total.final)} بدل ${formatPrice(phase.total.shown)}. افتح واتساب لإرسال الرسالة، أو تواصل مع الصالون إذا ما بدك تكمل.`}
            </Notice>
          ) : (
            <Text variant="callout" tone="muted" align="center">
              إذا لم يُفتح واتساب تلقائياً، افتحه من هنا لإرسال الرسالة.
            </Text>
          )}
        </ScrollView>
        <BottomBar onHeight={setBarHeight}>
          <Button
            title="افتح واتساب"
            block
            style={styles.grow}
            icon={<WhatsAppIcon color={colors.onWhatsapp} />}
            onPress={() => Linking.openURL(phase.url).catch(() => {})}
          />
        </BottomBar>
      </>
    );
  }

  if (lines.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyState
          title="سلتك فارغة"
          message="اختر من المنتجات، ثم أرسل الطلب على واتساب."
          action={{
            title: 'تصفّح المنتجات',
            onPress: () => {
              router.back();
              router.navigate('/products');
            },
          }}
        />
      </View>
    );
  }

  // Lines that ran out and were removed no longer block sending.
  const stillBlocked = blocked.length > 0;

  return (
    <>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: margin, paddingBottom: barHeight + space[6] }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.group}>
          {lines.map((l, i) => (
            <Fragment key={l.id}>
              {i > 0 && <View style={styles.separator} />}
              <SwipeToRemove label={lineName(l) ?? l.name_ar} onRemove={() => changeQty(l, 0)}>
                <LineRow line={l} out={unavailable.has(l.id)} onQty={(qty) => changeQty(l, qty)} />
              </SwipeToRemove>
            </Fragment>
          ))}
        </View>
        <Text variant="footnote" tone="muted" style={styles.groupNote}>
          اسحب منتجاً لليمين لحذفه.
        </Text>

        <Text variant="footnote" tone="muted" weight={500} style={styles.groupTitle} accessibilityRole="header">
          بياناتك للطلب
        </Text>
        <View style={[styles.group, styles.fields]}>
          <View style={styles.field}>
            <Text variant="footnote" weight={500}>
              الاسم
            </Text>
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
            <Text variant="footnote" weight={500}>
              المنطقة (اختياري)
            </Text>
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
            <Text variant="footnote" weight={500}>
              رقم الجوال
            </Text>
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
        </View>

        {changedNote && phase.kind !== 'error' && <Notice>{changedNote}</Notice>}

        {phase.kind === 'error' && (
          <Notice>
            {phase.message}
            {phase.contact && (
              <>
                {' '}
                <Text
                  variant="callout"
                  tone="accent"
                  style={styles.link}
                  onPress={() => Linking.openURL(whatsappChatUrl()).catch(() => {})}
                  accessibilityRole="link"
                >
                  تواصل مع الصالون
                </Text>
              </>
            )}
          </Notice>
        )}

        <Text variant="footnote" tone="muted" align="center">
          سيُفتح واتساب برسالة جاهزة، والدفع عند الاستلام.
        </Text>
      </ScrollView>

      <BottomBar onHeight={setBarHeight} keyboard="hide">
        <View style={styles.grow}>
          <View style={styles.total}>
            <Text variant="callout" tone="muted">
              المجموع
            </Text>
            <Text variant="title" weight={700} tabular>
              {formatPrice(total)}
            </Text>
          </View>
          <Button
            title={sending ? 'جارٍ تجهيز الطلب…' : 'أرسل الطلب على واتساب'}
            block
            loading={sending}
            disabled={stillBlocked}
            icon={sending ? undefined : <WhatsAppIcon color={colors.onWhatsapp} />}
            onPress={submit}
          />
        </View>
      </BottomBar>
    </>
  );
}

/** One line: the photo, the name and what it is, the line's total, and the stepper («−» at one removes it). */
function LineRow({ line: l, out, onQty }: { line: CartLine; out: boolean; onQty: (qty: number) => void }) {
  const full = lineName(l);
  const src = productImageSrc(l.image_path, 'sm');
  const was = l.compare_at_ils && l.compare_at_ils > l.price_ils ? l.compare_at_ils * l.qty : null;
  return (
    <View style={styles.line}>
      <View style={styles.thumb}>
        {src ? (
          <Image source={src} style={[StyleSheet.absoluteFill, out && styles.dim]} contentFit="contain" cachePolicy="memory-disk" />
        ) : (
          <BrandMark kind="bottle" color={colors.lineStrong} height={28} />
        )}
      </View>
      <View style={styles.lineText}>
        <Text variant="callout" weight={600} tone={out ? 'muted' : 'ink'} numberOfLines={2}>
          {l.name_ar}
        </Text>
        <Text variant="footnote" numberOfLines={1} style={out ? styles.outText : styles.meta}>
          {out ? 'نفدت الكمية، احذفه من السلة' : lineMeta(l)}
        </Text>
        <View style={styles.priceRow} accessible accessibilityLabel={was ? `قبل الخصم ${was} شيكل، الآن ${l.price_ils * l.qty}` : `${l.price_ils * l.qty} شيكل`}>
          <Text variant="callout" weight={600} tabular style={out && styles.struck}>
            {formatPrice(l.price_ils * l.qty)}
          </Text>
          {was ? (
            <Text variant="footnote" tone="muted" tabular style={styles.struck}>
              {formatPrice(was)}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.stepper}>
        <StepButton
          onPress={() => onQty(l.qty + 1)}
          disabled={out || l.qty >= MAX_QTY}
          label={`زيادة ${full}`}
          icon={<Plus size={16} color={colors.ink} strokeWidth={2.5} />}
        />
        <Text variant="callout" weight={600} tabular align="center" style={styles.qty} accessibilityLabel={`الكمية ${l.qty}`}>
          {l.qty}
        </Text>
        <StepButton
          onPress={() => onQty(out ? 0 : l.qty - 1)}
          label={l.qty === 1 || out ? `احذف ${full}` : `إنقاص ${full}`}
          icon={<Minus size={16} color={colors.ink} strokeWidth={2.5} />}
        />
      </View>
    </View>
  );
}

function StepButton({ onPress, disabled, label, icon }: { onPress: () => void; disabled?: boolean; label: string; icon: React.ReactNode }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      scaleTo={0.9}
      hitSlop={(TOUCH - layout.compact) / 2}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.step, disabled && styles.stepOff]}
    >
      {icon}
    </PressableScale>
  );
}

/** A note to read before sending (a price changed, an error): a white card with an orange edge. */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.notice} accessibilityRole="alert">
      <Text variant="callout">{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  head: { flexDirection: 'row', alignItems: 'center', paddingTop: space[4], paddingBottom: space[2] },
  headTitle: { flex: 1 },
  close: { width: TOUCH, height: TOUCH, alignItems: 'flex-end', justifyContent: 'center' },
  closeDisc: { width: space[8], height: space[8], borderRadius: radius.pill, backgroundColor: ui.fill, alignItems: 'center', justifyContent: 'center' },
  content: { gap: space[2], paddingTop: space[2] },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: layout.sectionGap * 2 },
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space[3] },
  group: { backgroundColor: ui.card, borderRadius: radius.md, borderWidth: hairline, borderColor: ui.separator, overflow: 'hidden' },
  groupNote: { paddingHorizontal: layout.cardPadding, marginBottom: space[4] },
  groupTitle: { paddingHorizontal: layout.cardPadding },
  separator: { height: hairline, backgroundColor: ui.separator, marginStart: layout.cardPadding + space[12] + space[3] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingHorizontal: layout.cardPadding },
  thumb: {
    width: space[12],
    height: space[12] + space[3],
    borderRadius: radius.md / 2,
    backgroundColor: colors.stage,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.45 },
  lineText: { flex: 1, gap: 2 },
  meta: { color: colors.inkMuted },
  outText: { color: colors.oud },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
  struck: { textDecorationLine: 'line-through' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, backgroundColor: ui.fill },
  step: { width: layout.compact, height: layout.compact, alignItems: 'center', justifyContent: 'center' },
  stepOff: { opacity: 0.3 },
  qty: { minWidth: space[5] },
  fields: { padding: layout.cardPadding, gap: space[4], marginBottom: space[2] },
  field: { gap: space[1] },
  textInput: { textAlign: 'right', writingDirection: 'rtl' },
  notice: {
    padding: layout.cardPadding,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: colors.oud,
    borderStartWidth: space[1],
    backgroundColor: ui.card,
  },
  link: { textDecorationLine: 'underline' },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: space[2] },
  grow: { flex: 1 },
});
