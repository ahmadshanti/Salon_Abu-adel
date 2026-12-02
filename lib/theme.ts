import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

/*
  The website's design tokens (../Adli/src/styles/tokens.css, «adli-design-1», Abu Adel's decision 2026-10-25), the
  only place a colour, radius, spacing or font size is written in the app. Screens read these values; they never
  hard-code one.

  The website's colours (`colors`, `band`) and the native app's system built on them in the design pass (D1–D7):
  `ui` (surfaces), `text` (the one type scale), `space` / `layout` (the 4-pt grid and the shared measures), `radius`,
  `motion`. The website's own type styles, hairline radius and shadows were removed in D7, once no screen read them.

  Day only: the website's default for everyone (night is a choice there, not offered in the app). The green band
  (the website's [data-theme="green"]: the footer, the services marquee) has its own set, `band`.
  Red (`book`) only on booking buttons; a destructive action is red text (`sale`), never a red fill.
*/

export const colors = {
  ground: '#FFFFFF',
  surface: '#F5F7F5',
  surfaceSunk: '#ECEFEC',
  line: '#E3E8E4',
  lineStrong: '#B9C3BC',
  ink: '#1A1F1C',
  inkMuted: '#5F6B64',
  /** Green fill: primary button, chosen chip, chosen day / time. */
  accent: '#3E7A5A',
  /** The same green as text, links, outlines, secondary buttons, the mono logo. */
  accentInk: '#3E7A5A',
  onAccent: '#FFFFFF',
  /** Booking buttons only. */
  book: '#D92D20',
  onBook: '#FFFFFF',
  sale: '#B42318',
  saleSoft: '#FEE4E2',
  oud: '#A8441E',
  onWhatsapp: '#FFFFFF',
  scrim: '#0D1210',
  media: '#0F1411',
  /** The product card's light stage. */
  stage: '#F3F5F3',
  ribbonNew: '#2F6046',
  onRibbon: '#FFFFFF',
  /** The chosen service's ground on /booking: color-mix(in srgb, var(--accent) 8%, var(--surface)). */
  accentWash: '#E6EDE9',
} as const;

/**
 * The card photo's blend with the stage. The website multiplies the photo into `stage` (mix-blend-mode: multiply), so a
 * white photo ground takes the stage's colour. React Native has no blend modes; multiplying by a constant colour is the
 * same as laying this colour over the photo at this opacity: white becomes #F3F5F3 (the stage), black stays black, and
 * every other colour darkens by ≈4.5%, as the multiply would.
 */
export const stageMultiply = { color: '#002A00', opacity: 1 - 243 / 255 } as const;

/** The green band: the same green in both themes, white text. */
export const band = {
  ground: '#3E7A5A',
  surface: '#366D50',
  surfaceSunk: '#2F6046',
  line: '#5E9479',
  lineStrong: '#8DB5A0',
  ink: '#FFFFFF',
  inkMuted: '#EEF6F1',
  accent: '#FFFFFF',
  onAccent: '#2F6046',
} as const;

/** The 4px grid: space[4] is 16px. */
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  12: 48,
  16: 64,
  24: 96,
} as const;

export const radius = {
  /** Panels and the photo frame; the app's cards and inputs. */
  md: 12,
  /** Sheets and large media. */
  lg: 16,
  /** Buttons and chips. */
  pill: 999,
} as const;

/* ---------- Fonts: one font, Readex Pro, for everything (headings at 700) ---------- */

/** The files loaded in app/_layout.tsx (@expo-google-fonts/readex-pro: the same Readex Pro as the website, as TTF). */
export const fontFiles = {
  light: 'ReadexPro_300Light',
  regular: 'ReadexPro_400Regular',
  medium: 'ReadexPro_500Medium',
  semibold: 'ReadexPro_600SemiBold',
  bold: 'ReadexPro_700Bold',
} as const;

/** React Native picks a custom font by file, not by fontWeight: always set the weight through this. */
export const font = (weight: 300 | 400 | 500 | 600 | 700): TextStyle => ({
  fontFamily:
    weight === 300
      ? fontFiles.light
      : weight === 400
        ? fontFiles.regular
        : weight === 500
          ? fontFiles.medium
          : weight === 600
            ? fontFiles.semibold
            : fontFiles.bold,
});

/** Minimum touch target. */
export const TOUCH = 44;

/* =====================================================================================================================
   The native app's system (design pass D1). Screens moved to components/ui read only what is below, plus `colors`.
   ===================================================================================================================== */

/** Surfaces: an off-white ground, white cards on it with a hairline border or a soft shadow (never both). */
export const ui = {
  /** The screen's ground (the website's surface). */
  background: colors.surface,
  /** Cards, list groups, sheets, bars. */
  card: colors.ground,
  /** Pressed rows and empty fields. */
  fill: colors.surfaceSunk,
  /** Hairlines between rows and around cards. */
  separator: colors.line,
  /** Skeleton blocks. */
  skeleton: colors.surfaceSunk,
  /** The light passing over a skeleton block (white, half see-through). */
  shimmer: 'rgba(255, 255, 255, 0.7)',
  /** Its clear edges (white at nothing, so the light fades without a grey seam). */
  shimmerClear: 'rgba(255, 255, 255, 0)',
  /** A green icon's tile in a list row. */
  iconTile: colors.accentWash,
  /** A dark disc over a photo or a video (the full-screen gallery's counter and ×): the scrim, see-through. */
  veil: 'rgba(13, 18, 16, 0.45)',
} as const;

/**
 * The type scale, one for the whole app (iOS sizes, Readex Pro). Line heights are taller than Latin text needs:
 * Arabic has deep descenders and marks above and below the line. Readex Pro's own line is 1.25× its size (ascent
 * 1.0, descent 0.25): iOS clips the top of the glyphs when a line is shorter than that, so every step is at least
 * 1.3× (checked below in development) and the large numerals (`price`, `largeTitle`) get more. A screen never sets
 * its own, shorter lineHeight.
 */
export const text = {
  largeTitle: { ...font(700), fontSize: 30, lineHeight: 44 },
  /** Prices and totals: Readex Pro's tall numerals at 22 pt, with room above them. */
  price: { ...font(700), fontSize: 22, lineHeight: 34 },
  title: { ...font(600), fontSize: 22, lineHeight: 32 },
  headline: { ...font(600), fontSize: 17, lineHeight: 26 },
  body: { ...font(400), fontSize: 16, lineHeight: 26 },
  callout: { ...font(400), fontSize: 15, lineHeight: 24 },
  footnote: { ...font(400), fontSize: 13, lineHeight: 20 },
  caption: { ...font(400), fontSize: 12, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof text;

/** Line height ≥ 1.3× the size (≥ 1.45× from 20 pt): shorter lines cut Readex Pro's tops on iOS. */
export const MIN_LINE = 1.3;
export const MIN_LINE_LARGE = 1.45;
if (__DEV__) {
  for (const [name, s] of Object.entries(text)) {
    const min = s.fontSize >= 20 ? MIN_LINE_LARGE : MIN_LINE;
    if (s.lineHeight < s.fontSize * min) console.error(`text.${name}: lineHeight ${s.lineHeight} is under ${min}× ${s.fontSize}`);
  }
}

/** Spacing on the 4-pt grid, and the few fixed measures every screen shares. */
export const layout = {
  /** The screen's side margin; `marginLarge` from `largePhone` points wide. */
  margin: 16,
  marginLarge: 20,
  largePhone: 428,
  /** Inside a card or a list row. */
  cardPadding: 16,
  /** Between cards, and between a section's title and its content. */
  cardGap: 12,
  /** Between sections of a screen. */
  sectionGap: 32,
  /** The small navigation bar under the status bar. */
  navBar: 44,
  /** The tab bar above the home indicator (Readex Pro's labels need more than the default 49). */
  tabBar: 56,
  /** A list row's minimum height (52 with an icon tile). */
  row: 48,
  rowWithIcon: 52,
  /** An icon tile in a list row. */
  iconTile: 30,
  /** The main button. */
  button: 50,
  /** A compact button or chip (its touch area is still TOUCH). */
  compact: 36,
  /** The round × that closes a sheet (its touch area is still TOUCH). */
  closeDisc: 30,
} as const;

export const hairline = StyleSheet.hairlineWidth;

/** The soft card shadow (instead of a border, never with one). */
export const shadowCard: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

/** Motion: springs for things that move, short timings for fades. Reduce Motion turns movement into fades. */
export const motion = {
  pressScale: 0.97,
  pressOpacity: 0.85,
  /** Press in / out: quick, no bounce. */
  press: { damping: 30, stiffness: 600, mass: 0.6 },
  /** Sheets, bars, thumbs: settles with a hint of life. */
  spring: { damping: 26, stiffness: 300, mass: 0.9 },
  fast: 160,
  normal: 240,
  slow: 360,
} as const;
