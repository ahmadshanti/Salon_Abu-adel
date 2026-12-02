import { Camera, MapPin, Phone } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { SALON } from '../../lib/salon';
import { colors, radius, space, ui } from '../../lib/theme';
import { salonTelUrl, whatsappChatUrl } from '../../lib/whatsapp';
import { WhatsAppIcon } from '../icons';
import { ListGroup, ListRow } from '../ui/List';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useOpenInMaps } from './OpenInMaps';
import { SalonMap } from './SalonMap';
import { SectionHeader } from './SectionHeader';

/*
  «الصالون», the end of الرئيسية (the website's «الصالون» and SalonLocation, with the footer's links): one line about
  the salon, the map as a card (still, mounted only once it comes near the screen; a tap asks «افتح في» Apple Maps,
  Google Maps or Waze), then the ways to reach it as
  a grouped list: the address, WhatsApp, a call, Instagram. The credit line is in حسابي.
*/
export function SalonSection({ near }: { near: boolean }) {
  const margin = useScreenMargin();
  const place = SALON.address ?? SALON.city;
  const maps = useOpenInMaps();
  const openMap = maps.open;

  return (
    <View style={[styles.section, { paddingHorizontal: margin }]}>
      <SectionHeader title="الصالون" inset={false} />
      <Text variant="callout" tone="muted">
        {SALON.name} ({SALON.owner}) للحلاقة الرجالية والعطور في {SALON.city}. العطور والكريمات التي تراها هنا هي ما نستعمله
        ونثق به.
      </Text>

      {SALON.geo && (
        <PressableScale
          onPress={openMap}
          disabled={!openMap}
          haptic="light"
          scaleTo={0.985}
          accessibilityRole="link"
          accessibilityLabel={`الخريطة: ${place}`}
          accessibilityHint="افتح في تطبيق خرائط"
          style={styles.map}
        >
          {near ? <SalonMap lat={SALON.geo.lat} lng={SALON.geo.lng} title={SALON.name} /> : <View style={styles.mapWaiting} />}
          <View style={styles.mapLabel} pointerEvents="none">
            <Text variant="footnote" weight={600} tone="accent">
              افتح في الخرائط
            </Text>
          </View>
        </PressableScale>
      )}

      <ListGroup icons>
        <ListRow
          title="العنوان"
          subtitle={place}
          icon={<MapPin size={18} color={colors.accentInk} />}
          onPress={openMap}
          accessibilityHint="افتح في تطبيق خرائط"
        />
        <ListRow
          title="تواصل على واتساب"
          icon={<WhatsAppIcon size={18} color={colors.accentInk} />}
          onPress={() => Linking.openURL(whatsappChatUrl())}
        />
        <ListRow title="اتصل بالصالون" icon={<Phone size={18} color={colors.accentInk} />} onPress={() => Linking.openURL(salonTelUrl())} />
        {SALON.instagram && (
          <ListRow title="إنستغرام" icon={<Camera size={18} color={colors.accentInk} />} onPress={() => Linking.openURL(SALON.instagram!)} />
        )}
      </ListGroup>
      {maps.element}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
  mapWaiting: { flex: 1, backgroundColor: ui.fill },
  map: { height: 180, borderRadius: radius.lg, overflow: 'hidden', marginTop: space[2] },
  mapLabel: {
    position: 'absolute',
    bottom: space[3],
    end: space[3],
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.pill,
    backgroundColor: colors.ground,
  },
});
