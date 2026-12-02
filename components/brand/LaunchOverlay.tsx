import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors } from '../../lib/theme';
import { BrandMark } from './BrandMark';
import { DrawnLogo, drawnDuration, logoMark } from './DrawnLogo';
import { BRAND_SVGS } from './svgs';

/*
  The launch (design pass D2). The native splash is white with the seal, 160pt wide in the middle (app.json,
  expo-splash-screen). This overlay's first frame is that same picture, so the hand-over doesn't show. Then the full
  logo (DrawnLogo, the website's drawing) draws itself in the same spot and size: its seal lies exactly on the
  splash's seal while the still seal fades, then «عدلي», the bottle and «ADLI» in the file's order; it fills, holds a
  moment, and rises and fades while the app shows through. About 1.8 s; a tap skips to the end. With Reduce Motion
  the finished logo is simply there, then fades.
  It leaves only once the app under it is ready (`ready`: the fonts), so the home screen never shows half-drawn.
*/

/** The splash image's width (app.json: expo-splash-screen imageWidth). */
const SPLASH_WIDTH = 160;
/** The website's timing × this: the drawing done in ≈1.35 s. */
const SPEED = 0.4;
const HOLD = 150;
const LEAVE = 380;

function viewBoxOf(xml: string) {
  const [x, y, w, h] = (/viewBox="([^"]+)"/.exec(xml)?.[1] ?? '0 0 1 1').split(/\s+/).map(Number);
  return { x, y, w, h };
}

export function LaunchOverlay({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const leaving = useRef(false);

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

  const stillSeal = useSharedValue(1);
  const logoY = useSharedValue(0);
  const logoOpacity = useSharedValue(1);
  const ground = useSharedValue(1);

  // The first frame is the splash's picture: now the native splash can go.
  const onFirstLayout = () => {
    requestAnimationFrame(() => SplashScreen.hideAsync().catch(() => {}));
  };

  useEffect(() => {
    if (reduce) {
      stillSeal.value = 0;
      const t = setTimeout(() => setDrawn(true), 400);
      return () => clearTimeout(t);
    }
    // The still seal gives way while the drawing's seal is traced over it.
    stillSeal.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) });
    const total = drawnDuration(logoMark().paths.length, SPEED) * 1000;
    const t = setTimeout(() => setDrawn(true), total + HOLD);
    return () => clearTimeout(t);
  }, [reduce, stillSeal]);

  useEffect(() => {
    if (!ready || !(drawn || skipped) || leaving.current) return;
    leaving.current = true;
    const duration = skipped ? 220 : LEAVE;
    const out = Easing.bezier(0.4, 0, 1, 1);
    if (!reduce) logoY.value = withTiming(-28, { duration, easing: out });
    logoOpacity.value = withTiming(0, { duration: duration * 0.8, easing: out });
    stillSeal.value = withTiming(0, { duration: duration * 0.5 });
    ground.value = withDelay(duration * 0.25, withTiming(0, { duration: duration * 0.75 }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(onDone);
    }));
  }, [ready, drawn, skipped, reduce, logoY, logoOpacity, stillSeal, ground, onDone]);

  const groundStyle = useAnimatedStyle(() => ({ opacity: ground.value }));
  const logoStyle = useAnimatedStyle(() => ({ opacity: logoOpacity.value, transform: [{ translateY: logoY.value }] }));
  const sealStyle = useAnimatedStyle(() => ({ opacity: stillSeal.value }));

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onFirstLayout} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, groundStyle]} />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setSkipped(true)}
        accessibilityRole="button"
        accessibilityLabel="عدلي"
        accessibilityHint="اضغط للتخطي"
      >
        <Animated.View style={[styles.at, { left: place.left, top: place.top }, logoStyle]}>
          <DrawnLogo width={place.width} color={colors.accentInk} draw={!reduce} speed={SPEED} />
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
