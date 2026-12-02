import { createContext, useContext } from 'react';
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

/**
 * The line height of the paragraph a Text sits in. A nested Text (a smaller «₪», a bold word) takes it instead of its
 * own step's: on iOS a run with its own line height gets its own baseline shift, which lifts the big glyphs above the
 * paragraph's frame, where they are clipped (the card prices, fixed after the iPhone test of 2026-12-03).
 */
const ParagraphLine = createContext<number | null>(null);

/** Every text in the app: Readex Pro on the one type scale, right to left. A nested Text keeps its size and weight
 * but uses its paragraph's line height. */
export function Text({ variant = 'body', tone = 'ink', weight, tabular, align = 'start', ltr, style, children, ...props }: AppTextProps) {
  const paragraph = useContext(ParagraphLine);
  const lineHeight = paragraph ?? text[variant].lineHeight;
  return (
    <RNText
      {...props}
      style={[
        text[variant],
        { lineHeight, color: TONE[tone], writingDirection: ltr ? 'ltr' : 'rtl', textAlign: align === 'start' ? 'right' : align === 'end' ? 'left' : 'center' },
        weight ? font(weight) : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    >
      <ParagraphLine.Provider value={lineHeight}>{children}</ParagraphLine.Provider>
    </RNText>
  );
}
