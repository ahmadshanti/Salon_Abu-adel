import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PhoneField, type PhoneValue } from '../components/PhoneField';
import { TextField } from '../components/TextField';
import { Button } from '../components/ui/Button';
import { Notice } from '../components/ui/Notice';
import { PressableScale } from '../components/ui/PressableScale';
import { useScreenMargin } from '../components/ui/Screen';
import { Text } from '../components/ui/Text';
import { SIGN_IN_MESSAGES, SIGN_UP_MESSAGES, signIn, signUp } from '../lib/api';
import { EMAIL_INCOMPLETE, MIN_PASSWORD, isCompleteEmail } from '../lib/auth-rules';
import { SITE_URL } from '../lib/config';
import { NAME_PART_MAX, joinName, nameMessage, nameProblem, type NamePart } from '../lib/person-name';
import { PHONE_EXAMPLE, PHONE_MESSAGES, localForm, nationalMobile, phoneProblem } from '../lib/phone';
import { colors, hairline, layout, radius, space, TOUCH, ui } from '../lib/theme';
import { forgotPasswordUrl } from '../lib/whatsapp';

/*
  «دخول» and «حساب جديد», the website's /login (PhoneLoginForm) and /signup (SignupForm), as one sheet over the screen
  that asked (booking's «أكّد الحجز», later حسابي): closing it, or signing in, goes back to the same screen with the
  same choice. Both go through the website (/api/mobile/auth/*), then setSession() (lib/api.ts).
  Sign-in: the number without a prefix (either prefix finds the account) and the password; no account with the
  number → sign-up with it filled in, under the owner's words. «نسيت كلمة المرور؟» opens WhatsApp to the salon.
  The website's «ادخل بالإيميل» is not in the app: the mobile API signs in by number only.
  D6: a full-height sheet (the stack's modal) with a large title and no card; the main button is pinned at the
  bottom and rides above the keyboard; «نسيت كلمة المرور؟» and the switch between the two are plain buttons. Sign-in
  keeps its single number field without a prefix (either prefix finds the account); sign-up's number has the prefix
  as a segmented control (PhoneField).
*/

type Handed = { national: string; reason: 'no_account' | 'taken' } | null;

export default function SignInScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>(params.mode === 'up' ? 'up' : 'in');
  // The number carried between the two forms (the website: phone-handoff.ts in sessionStorage).
  const [handed, setHanded] = useState<Handed>(null);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const close = (
    <PressableScale onPress={done} accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
      <View style={styles.closeDisc}>
        <X size={16} color={colors.inkMuted} strokeWidth={2.5} />
      </View>
    </PressableScale>
  );
  const head = (
    <View style={styles.head}>
      <Text variant="largeTitle" accessibilityRole="header">
        {mode === 'in' ? 'دخول' : 'حساب جديد'}
      </Text>
      <Text variant="callout" tone="muted">
        {mode === 'in'
          ? 'برقم جوالك وكلمة المرور، لترى مواعيدك وطلباتك ويُملأ الحجز والطلب ببياناتك.'
          : 'الحساب اختياري: تقدر تطلب كضيف دائماً. مع الحساب تحفظ بياناتك وترى طلباتك.'}
      </Text>
    </View>
  );
  const foot = (
    <View style={styles.switch}>
      <Text variant="callout" tone="muted">
        {mode === 'in' ? 'ليس لديك حساب؟' : 'لديك حساب؟'}
      </Text>
      <Button
        title={mode === 'in' ? 'أنشئ حساباً' : 'ادخل'}
        variant="plain"
        onPress={() => {
          setHanded(null);
          setMode(mode === 'in' ? 'up' : 'in');
        }}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: Platform.OS === 'ios' ? space[2] : insets.top }]}>{close}</View>
      {mode === 'in' ? (
        <SignInForm
          key={`in-${handed?.national ?? ''}`}
          handed={handed}
          head={head}
          foot={foot}
          onDone={done}
          onNoAccount={(national) => {
            setHanded({ national, reason: 'no_account' });
            setMode('up');
          }}
        />
      ) : (
        <SignUpForm
          key={`up-${handed?.national ?? ''}`}
          handed={handed}
          head={head}
          foot={foot}
          onDone={done}
          onTaken={(national) => {
            setHanded({ national, reason: 'taken' });
            setMode('in');
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

/** Whether the keyboard is up (the pinned bar then sits on it, without the home indicator's room). */
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

/** The form's page: the scroll (title, fields, plain buttons), then the main button pinned under it. */
function Page({ children, button }: { children: ReactNode; button: ReactNode }) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  const keyboard = useKeyboardShown();
  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.page, { paddingHorizontal: margin }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {children}
      </ScrollView>
      <View style={[styles.bottom, { paddingHorizontal: margin, paddingBottom: (keyboard ? 0 : insets.bottom) + space[3] }]}>{button}</View>
    </>
  );
}

type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'error'; message: string; contact?: boolean };

function SignInForm({
  handed,
  head,
  foot,
  onDone,
  onNoAccount,
}: {
  handed: Handed;
  head: ReactNode;
  foot: ReactNode;
  onDone: () => void;
  onNoAccount: (national: string) => void;
}) {
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Sent here from sign-up («لهذا الرقم حساب عندنا»): the number is filled in until they type their own.
  const [typed, setPhone] = useState<string | null>(null);
  const phone = typed ?? (handed ? localForm(handed.national) : '');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const notice = handed?.reason === 'taken' && typed === null ? 'لهذا الرقم حساب عندنا. اكتب كلمة المرور وادخل.' : null;

  async function submit() {
    const national = nationalMobile(phone);
    if (!phone.trim()) return setStatus({ kind: 'error', message: PHONE_MESSAGES.empty });
    if (!national) return setStatus({ kind: 'error', message: PHONE_MESSAGES.number });
    if (!password) return setStatus({ kind: 'error', message: 'اكتب كلمة المرور.' });
    setStatus({ kind: 'busy' });
    const result = await signIn({ phone: national, password });
    if (result.ok) return onDone();
    // No account with this number: on to sign-up, the number filled in (the owner's choice on the website).
    if (result.error === 'no_account') return onNoAccount(national);
    setStatus({ kind: 'error', message: SIGN_IN_MESSAGES[result.error] });
  }

  const busy = status.kind === 'busy';
  return (
    <Page
      button={<Button title={busy ? 'جارٍ الدخول…' : 'دخول'} variant="primary" size="large" block disabled={busy} loading={busy} onPress={submit} />}
    >
      {head}
      {notice && <Hand>{notice}</Hand>}
      <TextField
        label="رقم الجوال"
        ltr
        value={phone}
        onChangeText={setPhone}
        onBlur={() => {
          const national = nationalMobile(phone);
          if (national) setPhone(localForm(national));
        }}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        placeholder={PHONE_EXAMPLE}
        maxLength={24}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="كلمة المرور"
        ltr
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        autoComplete="current-password"
        autoCapitalize="none"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {status.kind === 'error' && <Notice style={styles.notice}>{status.message}</Notice>}
      <Button
        title="نسيت كلمة المرور؟"
        variant="plain"
        onPress={() => Linking.openURL(forgotPasswordUrl(nationalMobile(phone))).catch(() => {})}
        style={styles.forgot}
      />
      {foot}
    </Page>
  );
}

/** A line handed over from the other form (the number carried across), on the green wash. */
function Hand({ children }: { children: string }) {
  return (
    <View style={styles.hand} accessibilityLiveRegion="polite">
      <Text variant="callout">{children}</Text>
    </View>
  );
}

const EMPTY_PHONE: PhoneValue = { value: '', valid: false, empty: true };

/** A name field's message, or undefined when it's fine. */
function nameError(part: NamePart, value: string) {
  const problem = nameProblem(value);
  return problem ? nameMessage(part, problem) : undefined;
}

function SignUpForm({
  handed,
  head,
  foot,
  onDone,
  onTaken,
}: {
  handed: Handed;
  head: ReactNode;
  foot: ReactNode;
  onDone: () => void;
  onTaken: (national: string) => void;
}) {
  const lastRef = useRef<ComponentRef<typeof TextInput>>(null);
  const firstRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  // Each name field's own message, shown once the form is sent; while it's corrected only that field is re-checked.
  const [nameErrors, setNameErrors] = useState<Partial<Record<NamePart, string>>>({});
  const [typed, setPhone] = useState<PhoneValue | null>(null);
  const phone = typed ?? (handed ? { value: `0${handed.national}`, valid: false, empty: false } : EMPTY_PHONE);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status | { kind: 'phone_taken'; national: string }>({ kind: 'idle' });

  async function submit() {
    const em = email.trim();
    const errors = { first: nameError('first', first), last: nameError('last', last) };
    setNameErrors(errors);
    const problem = phoneProblem(phone.value);
    setPhoneError(problem ? PHONE_MESSAGES[problem] : null);
    if (errors.first || errors.last) {
      setStatus({ kind: 'idle' });
      return (errors.first ? firstRef : lastRef).current?.focus();
    }
    if (problem) {
      setStatus({ kind: 'idle' });
      return phoneRef.current?.focus();
    }
    if (password.length < MIN_PASSWORD)
      return setStatus({ kind: 'error', message: `كلمة المرور قصيرة. اكتب ${MIN_PASSWORD} أحرف على الأقل.` });
    if (em && !isCompleteEmail(em)) return setStatus({ kind: 'error', message: EMAIL_INCOMPLETE });

    setStatus({ kind: 'busy' });
    // One field in the database, as on the website: «الأول العائلة».
    const result = await signUp({ fullName: joinName(first, last).slice(0, 80), phone: phone.value, password, email: em });
    if (result.ok) return onDone();
    if (result.error === 'phone_taken') return setStatus({ kind: 'phone_taken', national: nationalMobile(phone.value)! });
    if (result.error === 'phone_invalid') {
      setStatus({ kind: 'idle' });
      return setPhoneError(PHONE_MESSAGES.number);
    }
    setStatus({ kind: 'error', message: SIGN_UP_MESSAGES[result.error], contact: result.error === 'email_exists' });
  }

  const busy = status.kind === 'busy';
  return (
    <Page
      button={
        status.kind === 'phone_taken' ? (
          <Button title="ادخل من هون" variant="primary" size="large" block onPress={() => onTaken(status.national)} />
        ) : (
          <Button
            title={busy ? 'جارٍ إنشاء الحساب…' : 'أنشئ الحساب'}
            variant="primary"
            size="large"
            block
            disabled={busy}
            loading={busy}
            haptic="success"
            onPress={submit}
          />
        )
      }
    >
      {head}
      {handed?.reason === 'no_account' && <Hand>{'شكلك نسيت تسجل\nسجل اول مرة من هان'}</Hand>}
      <TextField
        ref={firstRef}
        label="الاسم الأول"
        value={first}
        onChangeText={(v) => {
          setFirst(v);
          if (nameErrors.first) setNameErrors({ ...nameErrors, first: nameError('first', v) });
        }}
        error={nameErrors.first}
        textContentType="givenName"
        autoComplete="name-given"
        maxLength={NAME_PART_MAX + 10}
        returnKeyType="next"
        onSubmitEditing={() => lastRef.current?.focus()}
      />
      <TextField
        ref={lastRef}
        label="اسم العائلة"
        value={last}
        onChangeText={(v) => {
          setLast(v);
          if (nameErrors.last) setNameErrors({ ...nameErrors, last: nameError('last', v) });
        }}
        error={nameErrors.last}
        textContentType="familyName"
        autoComplete="name-family"
        maxLength={NAME_PART_MAX + 10}
        returnKeyType="next"
        onSubmitEditing={() => phoneRef.current?.focus()}
      />
      <TextField label="رقم الجوال" error={phoneError}>
        <PhoneField
          ref={phoneRef}
          defaultPhone={handed ? `0${handed.national}` : null}
          invalid={Boolean(phoneError)}
          onChange={(v) => {
            setPhone(v);
            if (phoneError) setPhoneError(null);
            if (status.kind === 'phone_taken') setStatus({ kind: 'idle' });
          }}
        />
      </TextField>
      <TextField
        label={`كلمة المرور (${MIN_PASSWORD} أحرف على الأقل)`}
        ltr
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
        autoCapitalize="none"
      />
      <TextField
        label="البريد الإلكتروني (اختياري)"
        ltr
        value={email}
        onChangeText={setEmail}
        hint="اختياري، بيساعدك تسترجع كلمة المرور إذا نسيتها."
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {status.kind === 'error' && (
        <Notice style={styles.notice} contact={status.contact ? 'تواصل معنا على واتساب' : undefined}>
          {status.message}
        </Notice>
      )}
      {status.kind === 'phone_taken' && (
        <Notice style={styles.notice}>لهذا الرقم حساب عندنا.</Notice>
      )}
      <Text variant="footnote" tone="muted">
        بإنشاء حساب توافق على{' '}
        <Text
          variant="footnote"
          tone="accent"
          weight={500}
          onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`).catch(() => {})}
          accessibilityRole="link"
        >
          سياسة الخصوصية
        </Text>
        .
      </Text>
      {foot}
    </Page>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  bar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space[3] },
  close: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  closeDisc: { width: layout.closeDisc, height: layout.closeDisc, borderRadius: radius.pill, backgroundColor: ui.fill, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  page: { paddingBottom: layout.sectionGap },
  head: { gap: space[2], marginBottom: space[6] },
  hand: { marginBottom: space[4], padding: layout.cardPadding, borderRadius: radius.md, backgroundColor: colors.accentWash },
  notice: { marginBottom: space[4] },
  forgot: { alignSelf: 'flex-start', marginStart: -space[2] },
  switch: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: space[6] },
  bottom: { paddingTop: space[3], borderTopWidth: hairline, borderTopColor: ui.separator, backgroundColor: ui.card },
});
