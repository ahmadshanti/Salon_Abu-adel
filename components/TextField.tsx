import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, space } from '../lib/theme';
import { fieldInput } from './PhoneField';
import { Text } from './ui/Text';

/**
 * A form field (D6): the label in footnote type, a white rounded field that turns green while typing in it, and under
 * it the error (an oud edge, the words in ink) or a hint. `ltr`: a number, a password or an email, typed left to
 * right. `children` replaces the field (PhoneField).
 */
export const TextField = forwardRef<
  ComponentRef<typeof TextInput>,
  TextInputProps & { label: string; error?: string | null; hint?: string; ltr?: boolean; children?: ReactNode }
>(function TextField({ label, error, hint, ltr, children, style, onFocus, onBlur, ...input }, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text variant="footnote" weight={500}>
        {label}
      </Text>
      {children ?? (
        <TextInput
          ref={ref}
          style={[fieldInput.input, ltr ? styles.ltr : styles.rtl, focused && fieldInput.focused, error ? fieldInput.invalid : null, style]}
          placeholderTextColor={colors.inkMuted}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...input}
        />
      )}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : hint ? (
        <Text variant="footnote" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/**
 * A field's error: the words in ink with an oud edge at their start. The edge is its own view in a row, so it is on
 * the right in Arabic on the phone and on the web alike (a border-start isn't, on the web).
 */
export function FieldError({ children }: { children: ReactNode }) {
  return (
    <View style={styles.errorRow} accessibilityRole="alert">
      <View style={styles.errorEdge} />
      <Text variant="footnote" style={styles.error}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2], marginBottom: space[4] },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  errorRow: { flexDirection: 'row', alignItems: 'stretch', gap: space[2] },
  errorEdge: { width: 2, backgroundColor: colors.oud },
  error: { flex: 1 },
});
