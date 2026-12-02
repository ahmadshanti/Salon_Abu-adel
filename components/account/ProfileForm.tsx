import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { updateMyProfile } from '../../lib/data';
import { isSingleWord } from '../../lib/person-name';
import type { Profile } from '../../lib/queries';
import { colors, radius, space } from '../../lib/theme';
import { Alert } from '../Alert';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { PhoneField, fieldInput, initialPhoneValue, type PhoneValue } from '../PhoneField';
import { TextField } from '../TextField';

/** «بياناتي» (the website's ProfileForm): the name, the area (optional) and the number the account signs in with. */
export function ProfileForm({ userId, email, profile }: { userId: string; email: string | null; profile: Profile }) {
  const areaRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [name, setName] = useState(profile.full_name ?? '');
  const [area, setArea] = useState(profile.area ?? '');
  const [phone, setPhone] = useState<PhoneValue>(() => initialPhoneValue(profile.phone));
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'ok' } | { kind: 'error'; error: string; field?: string }>({
    kind: 'idle',
  });
  // The nudge reads the saved name, as the website's (rendered from the profile).
  const [saved, setSaved] = useState(profile.full_name);
  const oneWord = isSingleWord(saved);
  const err = (f: string) => state.kind === 'error' && state.field === f;

  async function submit() {
    if (state.kind === 'busy') return;
    setState({ kind: 'busy' });
    const r = await updateMyProfile(userId, { full_name: name, area, phone: phone.value });
    if (r.ok) {
      setSaved(name.trim());
      return setState({ kind: 'ok' });
    }
    setState({ kind: 'error', error: r.error, field: r.field });
  }

  return (
    <View>
      {email && (
        <AppText style={styles.lede}>
          البريد: {'⁦'}
          {email}
          {'⁩'}
        </AppText>
      )}
      <TextField
        label="الاسم"
        value={name}
        onChangeText={setName}
        maxLength={80}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => areaRef.current?.focus()}
        style={err('full_name') ? fieldInput.invalid : undefined}
        // A gentle nudge, never a block: booking and ordering work the same with one word.
        hint={oneWord ? 'اسمك المحفوظ كلمة واحدة. أضف اسم العائلة بعده، ليظهر اسمك كاملاً على مواعيدك وطلباتك.' : undefined}
      />
      <TextField
        ref={areaRef}
        label="المنطقة (اختياري)"
        value={area}
        onChangeText={setArea}
        maxLength={80}
        placeholder="مثلاً: رفيديا"
        textContentType="addressCity"
        returnKeyType="next"
        onSubmitEditing={() => phoneRef.current?.focus()}
        style={err('area') ? fieldInput.invalid : undefined}
      />
      <TextField label="رقم الجوال">
        <PhoneField ref={phoneRef} defaultPhone={profile.phone} onChange={setPhone} invalid={err('phone')} />
      </TextField>
      {state.kind === 'error' && <Alert>{state.error}</Alert>}
      {state.kind === 'ok' && (
        <AppText style={styles.notice} accessibilityLiveRegion="polite">
          حُفظت بياناتك. ستُملأ تلقائياً في طلبك القادم.
        </AppText>
      )}
      <Button variant="primary" block onPress={submit} disabled={state.kind === 'busy'}>
        {state.kind === 'busy' ? 'جارٍ الحفظ…' : 'احفظ بياناتي'}
      </Button>
    </View>
  );
}

export const formStyles = StyleSheet.create({
  lede: { fontSize: 15, lineHeight: 15 * 1.7, color: colors.inkMuted, marginBottom: space[3] },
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
});

const styles = formStyles;
