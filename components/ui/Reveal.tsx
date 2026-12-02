import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { motion } from '../../lib/theme';

/*
  A section that may still be loading: its skeleton (the same size, so nothing below moves), then its content fading
  in over it. Sections that arrive together fade in one after the other, `order` steps apart, top first; the skeleton
  stays under the content until the fade is done, so there is never a blank moment. Content that is already there
  when the screen shows (saved on the phone, or fetched at launch) just shows, without a fade.
*/

const STEP = 70;

export function Reveal({ ready, order, skeleton, children }: { ready: boolean; order: number; skeleton: ReactNode; children: ReactNode }) {
  const atMount = useRef(ready);
  const [fading, setFading] = useState(false);
  const shown = useSharedValue(ready ? 1 : 0);

  useEffect(() => {
    if (!ready || atMount.current) return;
    setFading(true);
    shown.value = withDelay(
      order * STEP,
      withTiming(1, { duration: motion.slow }, (done) => {
        'worklet';
        if (done) scheduleOnRN(setFading, false);
      }),
    );
  }, [ready, order, shown]);

  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (!ready) return <>{skeleton}</>;
  return (
    <View>
      {fading && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {skeleton}
        </View>
      )}
      <Animated.View style={fade}>{children}</Animated.View>
    </View>
  );
}
