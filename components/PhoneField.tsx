import { forwardRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { PHONE_EXAMPLE, PREFIXES, fullMobile, localMobile, parseMobile, splitPasted, type Prefix } from '../lib/phone';
import { colors, font, layout, radius, space, text } from '../lib/theme';
import { SegmentedControl } from './ui/SegmentedControl';

/*
  The website's PhoneField (src/components/PhoneField.tsx), the same rules: the prefix (+970 / +972) chosen beside
  the field, the local number typed in it (05… / 5…; spaces and Arabic digits are fine). Both start empty and the
  prefix has no default: the same 05… number can be on WhatsApp under either, so only the person knows. Typing or
  pasting a full number that starts with +970, +972, 00970 or 00972 sets the prefix from it; nothing else changes the
  prefix, and nothing is guessed from the digits. The website's select is a segmented control here (D6), attached
  to the number in one field: «+970 | +972» on the left, the number after it, left to right as a phone number reads.
*/

export type PhoneValue = {
  /**
   * What to send: "+9705XXXXXXXX" when valid, "" when empty, otherwise the raw attempt (the server refuses it): the
   * bare local number when no prefix is chosen, so phoneProblem() can say which part is missing.
   */
  value: string;
  valid: boolean;
  empty: boolean;
};

type Choice = Prefix | '';

const clean = (s: string) => s.replace(/\s/g, '');

function valueOf(prefix: Choice, local: string): PhoneValue {
  const empty = local.trim() === '';
  const full = prefix ? fullMobile(prefix, local) : null;
  return { value: empty ? '' : (full ?? (prefix ? `+${prefix}${clean(local)}` : clean(local))), valid: full !== null, empty };
}

/** The value a saved number gives before anyone types (for a caller that keeps its own copy). */
export const initialPhoneValue = (phone: string | null | undefined): PhoneValue => {
  const p = parseMobile(phone);
  return p ? valueOf(p.prefix, p.local) : { value: '', valid: false, empty: true };
};

type Props = {
  /** A saved number (+970… / +972…) fills both parts: the person's own number and prefix. */
  defaultPhone?: string | null;
  invalid?: boolean;
  onChange?: (v: PhoneValue) => void;
  onSubmitEditing?: () => void;
};

export const PhoneField = forwardRef<ComponentRef<typeof TextInput>, Props>(function PhoneField({ defaultPhone, invalid, onChange, onSubmitEditing }, ref) {
  const saved = parseMobile(defaultPhone);
  const [prefix, setPrefix] = useState<Choice>(saved?.prefix ?? '');
  const [local, setLocal] = useState(saved?.local ? `0${saved.local}` : (defaultPhone ?? ''));
  const [focused, setFocused] = useState(false);

  function update(nextPrefix: Choice, nextLocal: string) {
    setPrefix(nextPrefix);
    setLocal(nextLocal);
    onChange?.(valueOf(nextPrefix, nextLocal));
  }

  // The prefix is marked only when it is what's missing (a full local number and no prefix).
  const prefixMissing = !!invalid && !prefix && localMobile(local) !== null;
  // Right to left: the number first (at the right), the prefix after it (at the left).
  return (
    <View style={[styles.box, focused && fieldInput.focused, invalid && fieldInput.invalid]}>
      <TextInput
        ref={ref}
        style={styles.input}
        value={local}
        onChangeText={(t) => {
          const pasted = splitPasted(t);
          if (pasted.prefix) update(pasted.prefix, pasted.local);
          else update(prefix, t);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          // Tidy a valid number to 05XXXXXXXX (drops spaces, Arabic digits; adds the 0 when typed without it).
          const l = localMobile(local);
          if (l && `0${l}` !== local) update(prefix, `0${l}`);
        }}
        onSubmitEditing={onSubmitEditing}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        maxLength={20}
        placeholder={PHONE_EXAMPLE}
        placeholderTextColor={colors.inkMuted}
        accessibilityLabel="رقم الجوال"
        accessibilityHint={invalid ? (prefixMissing ? 'اختر مقدمة الرقم' : 'الرقم غير صحيح') : undefined}
      />
      <View style={styles.prefix}>
        <SegmentedControl
          ltr
          options={PREFIXES.map((p) => ({ value: p, label: `+${p}` }))}
          value={prefix || null}
          onChange={(p) => update(p, local)}
          accessibilityLabel="مقدمة الرقم"
        />
      </View>
    </View>
  );
});

/** The app's text field (D6): white, rounded, a hairline that turns green while typing, oud when wrong. */
export const fieldInput = StyleSheet.create({
  input: {
    minHeight: layout.button,
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
    color: colors.ink,
    ...font(400),
    fontSize: text.body.fontSize,
    // The browser's own focus ring (web only): the green border already shows the field being typed in.
    outlineWidth: 0,
  },
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.oud },
});

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.button,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
  },
  input: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    paddingHorizontal: space[4],
    color: colors.ink,
    ...font(400),
    fontSize: text.body.fontSize,
    textAlign: 'left',
    writingDirection: 'ltr',
    outlineWidth: 0,
  },
  // Two equal segments, inside the field's edge.
  prefix: { width: layout.button * 3, marginHorizontal: space[1] },
});
