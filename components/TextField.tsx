import { forwardRef, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, font, space } from '../lib/theme';
import { AppText } from './AppText';
import { fieldInput } from './PhoneField';

/**
 * The website's .ad-field: the label, the field (or `children`, e.g. PhoneField), the error under it (an oud edge,
 * the text in ink), or a hint. `ltr`: a number, a password or an email, typed left to right.
 */
export const TextField = forwardRef<
  ComponentRef<typeof TextInput>,
  TextInputProps & { label: string; error?: string | null; hint?: string; ltr?: boolean; children?: ReactNode }
>(function TextField({ label, error, hint, ltr, children, style, ...input }, ref) {
  return (
    <View style={styles.field}>
      <AppText style={styles.label}>{label}</AppText>
      {children ?? (
        <TextInput
          ref={ref}
          style={[fieldInput.input, ltr ? styles.ltr : styles.rtl, error ? fieldInput.invalid : null, style]}
          placeholderTextColor={colors.inkMuted}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          {...input}
        />
      )}
      {error ? <FieldError>{error}</FieldError> : hint ? <AppText style={styles.hint}>{hint}</AppText> : null}
    </View>
  );
});

/**
 * A field's error (.ad-field__error): the text in ink with an oud edge at its start. The edge is its own view in a
 * row, so it is on the right in Arabic on the phone and on the web alike (a border-start isn't, on the web).
 */
export function FieldError({ children }: { children: ReactNode }) {
  return (
    <View style={styles.errorRow} accessibilityRole="alert">
      <View style={styles.errorEdge} />
      <AppText style={styles.error}>{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[1], marginBottom: space[3] },
  label: { ...font(500), fontSize: 14, lineHeight: 21 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  errorRow: { flexDirection: 'row', alignItems: 'stretch', gap: space[2] },
  errorEdge: { width: 2, backgroundColor: colors.oud },
  error: { flex: 1, fontSize: 13, lineHeight: 19 },
  hint: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
});
