import { MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { SALON } from '../../lib/salon';
import { colors, space, ui } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { Text } from '../ui/Text';

/*
  Android's stand-in for the map: Google's map view inside the app needs a Maps API key (and a billing account), so
  on Android the card shows the seal and the address instead (the owner's choice, 2026-12-17). The card around it
  still opens «افتح في» (Google Maps or Waze). The iPhone keeps the real map (SalonMap.tsx), the web its own file.
*/
export function SalonMap(_: { lat: number; lng: number; title: string }) {
  const place = SALON.address ?? SALON.city;
  return (
    <View style={[StyleSheet.absoluteFill, styles.ground]}>
      <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={56} />
      <View style={styles.place}>
        <MapPin size={16} color={colors.accentInk} />
        <Text variant="footnote" tone="muted" numberOfLines={2} style={styles.text}>
          {place}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ground: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
    paddingHorizontal: space[5],
    paddingBottom: space[6],
    backgroundColor: ui.fill,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  text: { flexShrink: 1, textAlign: 'center' },
});
