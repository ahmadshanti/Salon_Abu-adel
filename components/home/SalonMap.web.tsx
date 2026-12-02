import { StyleSheet, View } from 'react-native';
import { colors, ui } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';

/* The web build's stand-in for the map (react-native-maps has no web view): the seal on a quiet ground. */
export function SalonMap(_: { lat: number; lng: number; title: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.ground]}>
      <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={72} />
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { alignItems: 'center', justifyContent: 'center', backgroundColor: ui.fill },
});
