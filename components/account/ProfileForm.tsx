import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { updateMyProfile } from '../../lib/data';
import { isSingleWord } from '../../lib/person-name';
import type { Profile } from '../../lib/queries';
import { space } from '../../lib/theme';
import { PhoneField, fieldInput, initialPhoneValue, type PhoneValue } from '../PhoneField';
import { TextField } from '../TextField';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { Text } from '../ui/Text';

/** «بياناتي» (the website's ProfileForm): the name, the area (optional) and the number the account signs in with. */
export function ProfileForm({
  userId,
  email,
  profile,
  onSaved,
}: {
  userId: string;
  email: string | null;
  profile: Profile;
  /** Saved: what was sent (حسابي's card shows the new name and number). */
  onSaved?: (profile: Profile) => void;
}) {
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
      onSaved?.({ full_name: name.trim() || null, area: area.trim() || null, phone: phone.value || null });
      return setState({ kind: 'ok' });
    }
    setState({ kind: 'error', error: r.error, field: r.field });
  }

  return (
    <View>
      {email && (
        <Text variant="callout" tone="muted" style={styles.lede}>
          البريد: {'⁦'}
          {email}
          {'⁩'}
        </Text>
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
      {state.kind === 'error' && <Notice style={formStyles.done}>{state.error}</Notice>}
      {state.kind === 'ok' && (
        <Text variant="callout" tone="accent" style={styles.done} accessibilityLiveRegion="polite">
          حُفظت بياناتك. ستُملأ تلقائياً في طلبك القادم.
        </Text>
      )}
      <Button
        title={state.kind === 'busy' ? 'جارٍ الحفظ…' : 'احفظ بياناتي'}
        variant="primary"
        block
        onPress={submit}
        disabled={state.kind === 'busy'}
        haptic="success"
      />
    </View>
  );
}

export const formStyles = StyleSheet.create({
  lede: { marginBottom: space[4] },
  // A saved / changed line, over the button.
  done: { marginBottom: space[4] },
});

const styles = formStyles;
