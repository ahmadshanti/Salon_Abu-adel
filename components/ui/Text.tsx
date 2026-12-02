import { Text as RNText, type TextProps } from 'react-native';
import { colors, font, text, type TextVariant } from '../../lib/theme';

export type TextTone = 'ink' | 'muted' | 'accent' | 'onAccent' | 'book' | 'onBook' | 'destructive';

const TONE: Record<TextTone, string> = {
  ink: colors.ink,
  muted: colors.inkMuted,
  accent: colors.accentInk,
  onAccent: colors.onAccent,
  book: colors.book,
  onBook: colors.onBook,
  destructive: colors.sale,
};

export type AppTextProps = TextProps & {
  /** One step of the scale (lib/theme.ts `text`). Default `body`. */
  variant?: TextVariant;
  tone?: TextTone;
  /** Only when a step needs another weight (a price in `body` at 600). */
  weight?: 300 | 400 | 500 | 600 | 700;
  /** Figures of equal width: prices, times, counts. */
  tabular?: boolean;
  align?: 'start' | 'center' | 'end';
  /** Left to right inside: a phone number or a prefix («+970»). */
  ltr?: boolean;
};

/** Every text in the app: Readex Pro on the one type scale, right to left. */
export function Text({ variant = 'body', tone = 'ink', weight, tabular, align = 'start', ltr, style, ...props }: AppTextProps) {
  return (
    <RNText
      {...props}
      style={[
        text[variant],
        { color: TONE[tone], writingDirection: ltr ? 'ltr' : 'rtl', textAlign: align === 'start' ? 'right' : align === 'end' ? 'left' : 'center' },
        weight ? font(weight) : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    />
  );
}
