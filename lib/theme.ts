import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

/*
  The website's design tokens (../Adli/src/styles/tokens.css, «adli-design-1», Abu Adel's decision 2026-10-25), the
  only place a colour, radius, spacing or font size is written in the app. Screens read these values; they never
  hard-code one.

  Two layers while the design pass (D1–D7) moves the screens over:
    - the native app's system, at the bottom of this file (`ui`, `text`, `layout`, `motion`): the type scale, the
      4-pt spacing, the surfaces and radii every screen uses once it is moved to components/ui;
    - the website's tokens above it (`type`, the larger `space` steps, `radius.hair`), still read by the screens not
      moved yet. They go when the last screen is moved.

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
  accentBright: '#346A4D',
  onAccent: '#FFFFFF',
  /** Booking buttons only. */
  book: '#D92D20',
  bookBright: '#B42318',
  onBook: '#FFFFFF',
  sale: '#B42318',
  saleSoft: '#FEE4E2',
  oud: '#A8441E',
  whatsapp: '#3E7A5A',
  onWhatsapp: '#FFFFFF',
  scrim: '#0D1210',
  media: '#0F1411',
  /** The product card's light stage. */
  stage: '#F3F5F3',
  ribbonNew: '#2F6046',
  onRibbon: '#FFFFFF',
  /** The chosen service's ground on /booking: color-mix(in srgb, var(--accent) 8%, var(--surface)). */
  accentWash: '#E6EDE9',
  /** «ما لقيت وقت بناسبك؟» on /booking: color-mix(in srgb, var(--accent) 10%, var(--surface)). */
  accentWashStrong: '#E3EBE6',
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
  /** Fields and rows. */
  hair: 2,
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

/** The website's type styles (tokens.css). Arabic text never under 13px. */
export const type = {
  displayLg: { ...font(700), fontSize: 30, lineHeight: 30 * 1.35 },
  displayMd: { ...font(700), fontSize: 30, lineHeight: 30 * 1.35 },
  title: { ...font(600), fontSize: 24, lineHeight: 24 * 1.5 },
  bodyLg: { ...font(300), fontSize: 18, lineHeight: 18 * 1.85 },
  body: { ...font(400), fontSize: 16, lineHeight: 16 * 1.75 },
  label: { ...font(500), fontSize: 14, lineHeight: 14 * 1.5 },
  caption: { ...font(400), fontSize: 13, lineHeight: 13 * 1.5 },
  price: { ...font(600), fontSize: 22, lineHeight: 22 * 1.2 },
} satisfies Record<string, TextStyle>;

/* ---------- Shadows (no grey shadows under cards) ---------- */

/** --shadow-glow: around the chosen product and the primary button. */
export const shadowGlow: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.1,
  shadowRadius: 14,
};

/** --shadow-panel: the layers' top edge and sheets. */
export const shadowPanel: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: -10 },
  shadowOpacity: 0.06,
  shadowRadius: 16,
};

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
 * Arabic has deep descenders and marks above and below the line.
 */
export const text = {
  largeTitle: { ...font(700), fontSize: 30, lineHeight: 42 },
  title: { ...font(600), fontSize: 22, lineHeight: 32 },
  headline: { ...font(600), fontSize: 17, lineHeight: 26 },
  body: { ...font(400), fontSize: 16, lineHeight: 26 },
  callout: { ...font(400), fontSize: 15, lineHeight: 24 },
  footnote: { ...font(400), fontSize: 13, lineHeight: 20 },
  caption: { ...font(400), fontSize: 12, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof text;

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
