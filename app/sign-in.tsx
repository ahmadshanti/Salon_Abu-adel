import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../components/Alert';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { PhoneField, type PhoneValue } from '../components/PhoneField';
import { TextField } from '../components/TextField';
import { BrandMark } from '../components/brand/BrandMark';
import { SIGN_IN_MESSAGES, SIGN_UP_MESSAGES, signIn, signUp } from '../lib/api';
import { EMAIL_INCOMPLETE, MIN_PASSWORD, isCompleteEmail } from '../lib/auth-rules';
import { SITE_URL } from '../lib/config';
import { NAME_PART_MAX, joinName, nameMessage, nameProblem, type NamePart } from '../lib/person-name';
import { PHONE_EXAMPLE, PHONE_MESSAGES, localForm, nationalMobile, phoneProblem } from '../lib/phone';
import { colors, font, radius, space, TOUCH } from '../lib/theme';
import { forgotPasswordUrl } from '../lib/whatsapp';

/*
  «دخول» and «حساب جديد», the website's /login (PhoneLoginForm) and /signup (SignupForm), as one sheet over the screen
  that asked (booking's «أكّد الحجز», later حسابي): closing it, or signing in, goes back to the same screen with the
  same choice. Both go through the website (/api/mobile/auth/*), then setSession() (lib/api.ts).
  Sign-in: the number without a prefix (either prefix finds the account) and the password; no account with the
  number → sign-up with it filled in, under the owner's words. «نسيت كلمة المرور؟» opens WhatsApp to the salon.
  The website's «ادخل بالإيميل» is not in the app: the mobile API signs in by number only.
*/

type Handed = { national: string; reason: 'no_account' | 'taken' } | null;

export default function SignInScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>(params.mode === 'up' ? 'up' : 'in');
  // The number carried between the two forms (the website: phone-handoff.ts in sessionStorage).
  const [handed, setHanded] = useState<Handed>(null);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + space[12] }]} keyboardShouldPersistTaps="handled">
        <View style={styles.bar}>
          <Pressable
            onPress={done}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <AppText style={styles.closeText}>×</AppText>
          </Pressable>
        </View>
        <View style={styles.card}>
          <View style={styles.seal}>
            <BrandMark kind="logo" tone="mono" color={colors.accentInk} width={128} label="عدلي" />
          </View>
          <AppText style={styles.title} accessibilityRole="header">
            {mode === 'in' ? 'دخول' : 'حساب جديد'}
          </AppText>
          <AppText style={styles.lede}>
            {mode === 'in'
              ? 'برقم جوالك وكلمة المرور، لترى مواعيدك وطلباتك ويُملأ الحجز والطلب ببياناتك.'
              : 'الحساب اختياري: تقدر تطلب كضيف دائماً. مع الحساب تحفظ بياناتك وترى طلباتك.'}
          </AppText>
          {mode === 'in' ? (
            <SignInForm
              key={`in-${handed?.national ?? ''}`}
              handed={handed}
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
              onDone={done}
              onTaken={(national) => {
                setHanded({ national, reason: 'taken' });
                setMode('in');
              }}
            />
          )}
          <View style={styles.footer}>
            <AppText style={styles.footerText}>{mode === 'in' ? 'ليس لديك حساب؟' : 'لديك حساب؟'}</AppText>
            <Pressable
              onPress={() => {
                setHanded(null);
                setMode(mode === 'in' ? 'up' : 'in');
              }}
              accessibilityRole="link"
              style={styles.footerLink}
            >
              <AppText style={styles.link}>{mode === 'in' ? 'أنشئ حساباً' : 'ادخل'}</AppText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'error'; message: string; contact?: boolean };

function SignInForm({ handed, onDone, onNoAccount }: { handed: Handed; onDone: () => void; onNoAccount: (national: string) => void }) {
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
    <View>
      {notice && <AppText style={styles.notice}>{notice}</AppText>}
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
      {status.kind === 'error' && <Alert>{status.message}</Alert>}
      <View style={styles.row}>
        <Pressable
          onPress={() => Linking.openURL(forgotPasswordUrl(nationalMobile(phone))).catch(() => {})}
          accessibilityRole="link"
          style={styles.linkBox}
        >
          <AppText style={styles.link}>نسيت كلمة المرور؟</AppText>
        </Pressable>
      </View>
      <Button variant="primary" block disabled={busy} onPress={submit}>
        {busy ? 'جارٍ الدخول…' : 'دخول'}
      </Button>
    </View>
  );
}

const EMPTY_PHONE: PhoneValue = { value: '', valid: false, empty: true };

/** A name field's message, or undefined when it's fine. */
function nameError(part: NamePart, value: string) {
  const problem = nameProblem(value);
  return problem ? nameMessage(part, problem) : undefined;
}

function SignUpForm({ handed, onDone, onTaken }: { handed: Handed; onDone: () => void; onTaken: (national: string) => void }) {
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
    <View>
      {handed?.reason === 'no_account' && (
        <AppText style={styles.notice}>{'شكلك نسيت تسجل\nسجل اول مرة من هان'}</AppText>
      )}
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
      {status.kind === 'error' && <Alert contact={status.contact ? 'تواصل معنا على واتساب' : undefined}>{status.message}</Alert>}
      {status.kind === 'phone_taken' ? (
        <View style={styles.exists}>
          <AppText style={styles.lede} accessibilityRole="alert">
            لهذا الرقم حساب عندنا.
          </AppText>
          <Button variant="primary" block onPress={() => onTaken(status.national)}>
            ادخل من هون
          </Button>
        </View>
      ) : (
        <Button variant="primary" block disabled={busy} onPress={submit} style={styles.submit}>
          {busy ? 'جارٍ إنشاء الحساب…' : 'أنشئ الحساب'}
        </Button>
      )}
      <AppText style={styles.consent}>
        بإنشاء حساب توافق على{' '}
        <AppText
          style={styles.inlineLink}
          onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`).catch(() => {})}
          accessibilityRole="link"
        >
          سياسة الخصوصية
        </AppText>
        .
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  page: { paddingHorizontal: space[4], paddingTop: space[2] },
  bar: { flexDirection: 'row', justifyContent: 'flex-end' },
  close: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  closePressed: { backgroundColor: colors.surfaceSunk },
  closeText: { fontSize: 28, lineHeight: 32, color: colors.inkMuted, textAlign: 'center' },
  // The website's AuthShell card: a hairline, a gap, an inner hairline (the seal's rings).
  card: {
    gap: space[4],
    paddingVertical: space[8],
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
  },
  seal: { alignItems: 'center', marginBottom: space[2] },
  title: { ...font(700), fontSize: 28, lineHeight: 28 * 1.35, textAlign: 'center' },
  lede: { fontSize: 15, lineHeight: 15 * 1.7, color: colors.inkMuted, textAlign: 'center' },
  notice: {
    marginBottom: space[3],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.hair,
    backgroundColor: colors.surfaceSunk,
    fontSize: 15,
    lineHeight: 15 * 1.7,
  },
  row: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: space[3] },
  linkBox: { minHeight: TOUCH, justifyContent: 'center' },
  link: { fontSize: 14, color: colors.accentInk, textDecorationLine: 'underline' },
  inlineLink: { color: colors.accentInk, textDecorationLine: 'underline', fontSize: 13 },
  exists: { gap: space[3], marginTop: space[3] },
  submit: { marginTop: space[3] },
  consent: { marginTop: space[3], fontSize: 13, lineHeight: 19, color: colors.inkMuted, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: space[4],
    marginTop: space[4],
  },
  footerText: { fontSize: 14, color: colors.inkMuted },
  footerLink: { minHeight: TOUCH, justifyContent: 'center' },
});
