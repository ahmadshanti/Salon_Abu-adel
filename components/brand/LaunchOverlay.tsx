import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors } from '../../lib/theme';
import { BrandMark } from './BrandMark';
import { DrawnLogo, drawnAt, logoMark } from './DrawnLogo';
import { BRAND_SVGS } from './svgs';

/*
  The launch (design pass D2). The native splash is white with the seal, 160pt wide in the middle (app.json,
  expo-splash-screen). This overlay's first frame is that same picture, so the hand-over doesn't show. Once that frame
  is painted and the fonts are loaded, the full logo (DrawnLogo, the website's drawing) draws itself in the same spot
  and size: its seal lies exactly on the splash's seal while the still seal fades, then «عدلي», the bottle and «ADLI»
  in the file's order; it fills slowly, holds, then rises and fades while the app shows. About 3 s; a tap skips to the
  leaving. With Reduce Motion the finished logo is simply there, then fades.

  Smoothness: one shared value, `clock` (seconds), runs from 0 to the end on the UI thread; the strokes, the fills,
  the still seal, the rise and the fade are all read from it in worklets. Nothing goes through React while it plays.
  The app under it isn't mounted until the logo starts to leave (`onLeave`), so its first render and its data loads
  don't compete with the drawing.
*/

/** The splash image's width (app.json: expo-splash-screen imageWidth). */
const SPLASH_WIDTH = 160;
/** The finished logo, held still. */
const HOLD = 0.5;
/** Rising and fading. */
const LEAVE = 0.5;
/** With Reduce Motion: the finished logo, then a plain fade. */
const REDUCED_HOLD = 0.6;
const REDUCED_LEAVE = 0.4;
/** The still seal (the splash's picture) gives way while the drawn seal is traced over it. */
const SEAL_FADE = 0.35;
const RISE = 28;

function viewBoxOf(xml: string) {
  const [x, y, w, h] = (/viewBox="([^"]+)"/.exec(xml)?.[1] ?? '0 0 1 1').split(/\s+/).map(Number);
  return { x, y, w, h };
}

const leaveEase = Easing.in(Easing.quad);

export function LaunchOverlay({ ready, onLeave, onDone }: { ready: boolean; onLeave: () => void; onDone: () => void }) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const reduce = useReducedMotion();
  const mark = useMemo(logoMark, []);
  const [painted, setPainted] = useState(false);
  const started = useRef(false);

  const leaveAt = reduce ? REDUCED_HOLD : drawnAt(mark.paths.length) + HOLD;
  const end = leaveAt + (reduce ? REDUCED_LEAVE : LEAVE);

  // Where the logo goes so that its seal covers the splash's seal exactly.
  const place = useMemo(() => {
    const logo = viewBoxOf(BRAND_SVGS['adli-logo-mono'].xml);
    const seal = viewBoxOf(BRAND_SVGS['adli-seal'].xml);
    const scale = SPLASH_WIDTH / seal.w;
    const sealLeft = (screenW - SPLASH_WIDTH) / 2;
    const sealTop = (screenH - SPLASH_WIDTH) / 2;
    return {
      width: logo.w * scale,
      left: sealLeft - (seal.x - logo.x) * scale,
      top: sealTop - (seal.y - logo.y) * scale,
      sealLeft,
      sealTop,
    };
  }, [screenW, screenH]);

  const clock = useSharedValue(0);

  // The first frame (the splash's picture) is on screen two frames after layout: then the native splash goes.
  const onFirstLayout = () => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        SplashScreen.hideAsync().catch(() => {});
        setPainted(true);
      }),
    );
  };

  // Painted and the fonts loaded: the whole sequence is handed to the UI thread in one go.
  useEffect(() => {
    if (!painted || !ready || started.current) return;
    started.current = true;
    clock.value = withTiming(end, { duration: end * 1000, easing: Easing.linear }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(onDone);
    });
  }, [painted, ready, end, clock, onDone]);

  // The logo starts to leave: now the app may mount under it.
  useAnimatedReaction(
    () => clock.value >= leaveAt,
    (leaving, was) => {
      if (leaving && !was) scheduleOnRN(onLeave);
    },
    [leaveAt, onLeave],
  );

  // A tap jumps to the finished logo and leaves at once.
  const skip = () => {
    if (!started.current) return;
    const rest = end - leaveAt;
    cancelAnimation(clock);
    clock.value = Math.max(clock.value, leaveAt);
    clock.value = withTiming(end, { duration: rest * 600, easing: Easing.linear }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(onDone);
    });
  };

  const sealStyle = useAnimatedStyle(() => ({
    opacity: reduce ? (clock.value > 0 ? 0 : 1) : interpolate(clock.value, [0, SEAL_FADE], [1, 0], Extrapolation.CLAMP),
  }));
  const logoStyle = useAnimatedStyle(() => {
    const out = leaveEase(interpolate(clock.value, [leaveAt, end], [0, 1], Extrapolation.CLAMP));
    return {
      opacity: interpolate(out, [0, 0.8], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: reduce ? 0 : -RISE * out }],
    };
  });
  const groundStyle = useAnimatedStyle(() => ({
    // The app gets a short head start to render before it shows through.
    opacity: interpolate(clock.value, [leaveAt + (end - leaveAt) * 0.3, end], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onFirstLayout} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, groundStyle]} />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={skip}
        accessibilityRole="button"
        accessibilityLabel="عدلي"
        accessibilityHint="اضغط للتخطي"
      >
        <Animated.View style={[styles.at, { left: place.left, top: place.top }, logoStyle]}>
          <DrawnLogo mark={mark} width={place.width} color={colors.accentInk} clock={reduce ? null : clock} />
        </Animated.View>
        <Animated.View style={[styles.at, { left: place.sealLeft, top: place.sealTop }, sealStyle]} pointerEvents="none">
          <BrandMark kind="seal" width={SPLASH_WIDTH} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { backgroundColor: colors.ground },
  at: { position: 'absolute' },
});
