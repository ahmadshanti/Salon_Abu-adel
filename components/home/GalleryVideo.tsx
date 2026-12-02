import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { motion } from '../../lib/theme';

/*
  One of «زباينا المرتّبين»'s silent videos, playing on a loop over its poster (the caller draws the poster under it).
  Muted and mixed with other apps' sound, so the phone's music keeps playing. The video fades in on its first frame,
  so the poster never flashes black. Mounted only for the one item that plays (the website plays one at a time).
*/
export function GalleryVideo({ src, playing, fit = 'cover' }: { src: string; playing: boolean; fit?: 'cover' | 'contain' }) {
  const player = useVideoPlayer(src, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
  });
  const [shown, setShown] = useState(false);
  const fade = useSharedValue(0);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);

  useEffect(() => {
    fade.value = withTiming(shown ? 1 : 0, { duration: motion.normal });
  }, [shown, fade]);

  const style = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <View style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          nativeControls={false}
          allowsPictureInPicture={false}
          onFirstFrameRender={() => setShown(true)}
        />
      </View>
    </Animated.View>
  );
}
