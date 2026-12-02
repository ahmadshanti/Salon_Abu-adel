import { useMemo } from 'react';
import Animated, { Easing, useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { svgPathLength } from '../../lib/svg-path-length';
import { BRAND_SVGS } from './svgs';

/*
  The full logo drawing itself, then filling: the website's DrawnLogo (src/components/brand/DrawnLogo.tsx and the
  .ad-drawn rules in components.css) with react-native-svg and reanimated. The paths are the file's own
  (adli-logo-mono.svg, read from its XML here the way the website's lib/brand-paths.ts reads it), in one colour, so
  nothing is redrawn: the end state is the logo exactly. Each path, in the file's order, is traced by a 12-unit stroke,
  then filled while the stroke fades.

  The website measures every path as 1 (pathLength); react-native-svg has no pathLength, so each path's real length
  is computed from its `d` (lib/svg-path-length.ts, the same numbers as the browser's getTotalLength) and the dash
  is that long.

  Everything is driven by one `clock` (seconds since the drawing began), animated on the UI thread by the caller:
  every path reads its stroke and fill from it inside its animated props, so nothing goes through React while it
  plays. Without a clock the logo is simply there (Reduce Motion).
*/

/** The app's pace (the owner's choice, 2026-12-02): calmer than the website's hero. In seconds. */
export const DRAW = {
  /** Before the first stroke. */
  start: 0.05,
  /** Each path's stroke. */
  stroke: 0.9,
  /** Between one path's stroke and the next: they overlap. */
  stagger: 0.25,
  /** A path's fill begins this long after its own stroke began. */
  fillAfter: 0.55,
  /** The fill's slow fade-in (the stroke fades with it). */
  fill: 0.7,
} as const;

/** When the last path has filled, in seconds after the clock's start. */
export const drawnAt = (paths: number) => DRAW.start + DRAW.stagger * (paths - 1) + DRAW.fillAfter + DRAW.fill;

export type LogoMark = { viewBox: string; width: number; height: number; paths: string[]; lengths: number[] };

/** The logo file's viewBox and paths (the same regular expressions as the website's brand-paths.ts). */
export function logoMark(): LogoMark {
  const text = BRAND_SVGS['adli-logo-mono'].xml;
  const viewBox = /viewBox="([^"]+)"/.exec(text)?.[1] ?? '0 0 1 1';
  const paths = [...text.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  const [, , width, height] = viewBox.split(/\s+/).map(Number);
  return { viewBox, width, height, paths, lengths: paths.map(svgPathLength) };
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** A soft ease-in-out for the stroke and the fill alike: the fill keeps coming in until its end, so the hold reads as the hold. */
const strokeEase = Easing.inOut(Easing.sin);
const fillEase = Easing.inOut(Easing.sin);

export function DrawnLogo({
  mark,
  width,
  color,
  clock,
  label,
}: {
  /** logoMark(), computed once by the caller (the lengths are measured in JS). */
  mark: LogoMark;
  width: number;
  color: string;
  /** Seconds since the drawing began, on the UI thread; null: the finished logo, still. */
  clock: SharedValue<number> | null;
  label?: string;
}) {
  const height = (width * mark.height) / mark.width;
  const paths = useMemo(
    () =>
      mark.paths.map((d, i) =>
        clock ? (
          <DrawnPath key={i} d={d} length={mark.lengths[i]} index={i} color={color} clock={clock} />
        ) : (
          <Path key={i} d={d} fill={color} fillRule="evenodd" />
        ),
      ),
    [mark, color, clock],
  );
  return (
    <Svg
      width={width}
      height={height}
      viewBox={mark.viewBox}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    >
      {paths}
    </Svg>
  );
}

function DrawnPath({
  d,
  length,
  index,
  color,
  clock,
}: {
  d: string;
  length: number;
  index: number;
  color: string;
  clock: SharedValue<number>;
}) {
  const strokeFrom = DRAW.start + index * DRAW.stagger;
  const fillFrom = strokeFrom + DRAW.fillAfter;

  const props = useAnimatedProps(() => {
    const t = clock.value;
    const traced = strokeEase(Math.min(1, Math.max(0, (t - strokeFrom) / DRAW.stroke)));
    const filled = fillEase(Math.min(1, Math.max(0, (t - fillFrom) / DRAW.fill)));
    return {
      strokeDashoffset: length * (1 - traced),
      strokeOpacity: t < strokeFrom ? 0 : 1 - filled,
      fillOpacity: filled,
    };
  });

  return (
    <AnimatedPath
      d={d}
      strokeDasharray={[length, length]}
      fill={color}
      fillRule="evenodd"
      stroke={color}
      strokeWidth={12}
      strokeLinejoin="round"
      animatedProps={props}
    />
  );
}
