import { useEffect, useMemo } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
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
  is that long. The website's timing (a 2.2 s stroke, the fill from
  1.9 s for 0.9 s, 0.15 s between paths) is kept in proportion and scaled by `speed`.
*/

const SITE = { stroke: 2.2, fillAt: 1.9, fill: 0.9, step: 0.15, start: 0.1 };

type Mark = { viewBox: string; width: number; height: number; paths: string[]; lengths: number[] };

/** The logo file's viewBox and paths (the same regular expressions as the website's brand-paths.ts). */
export function logoMark(): Mark {
  const text = BRAND_SVGS['adli-logo-mono'].xml;
  const viewBox = /viewBox="([^"]+)"/.exec(text)?.[1] ?? '0 0 1 1';
  const paths = [...text.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  const [, , width, height] = viewBox.split(/\s+/).map(Number);
  return { viewBox, width, height, paths, lengths: paths.map(svgPathLength) };
}

/** When the last path has filled, in seconds, at this speed. */
export function drawnDuration(paths: number, speed: number) {
  return (SITE.start + SITE.fillAt + SITE.fill + SITE.step * (paths - 1)) * speed;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const ease = Easing.bezier(0.45, 0, 0.55, 1);
const easeOut = Easing.bezier(0.22, 1, 0.36, 1);

export function DrawnLogo({
  width,
  color,
  draw,
  speed = 1,
  label,
}: {
  width: number;
  color: string;
  /** false: the finished logo, still (Reduce Motion). */
  draw: boolean;
  /** 1 = the website's timing; 0.5 = twice as fast. */
  speed?: number;
  label?: string;
}) {
  const mark = useMemo(logoMark, []);
  const height = (width * mark.height) / mark.width;
  return (
    <Svg
      width={width}
      height={height}
      viewBox={mark.viewBox}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    >
      {mark.paths.map((d, i) => (
        <DrawnPath key={i} d={d} length={mark.lengths[i]} index={i} color={color} draw={draw} speed={speed} />
      ))}
    </Svg>
  );
}

function DrawnPath({
  d,
  length,
  index,
  color,
  draw,
  speed,
}: {
  d: string;
  length: number;
  index: number;
  color: string;
  draw: boolean;
  speed: number;
}) {
  // 0 → 1: the stroke traced; then 0 → 1: filled, the stroke gone.
  const traced = useSharedValue(draw ? 0 : 1);
  const filled = useSharedValue(draw ? 0 : 1);

  useEffect(() => {
    if (!draw) return;
    const ms = (s: number) => s * speed * 1000;
    traced.value = withDelay(ms(SITE.start + index * SITE.step), withTiming(1, { duration: ms(SITE.stroke), easing: ease }));
    filled.value = withDelay(ms(SITE.fillAt + index * SITE.step), withTiming(1, { duration: ms(SITE.fill), easing: easeOut }));
  }, [draw, index, speed, traced, filled]);

  const props = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - traced.value),
    strokeOpacity: draw ? 1 - filled.value : 0,
    fillOpacity: filled.value,
  }));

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

