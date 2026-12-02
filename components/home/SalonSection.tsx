import { Camera, MapPin, Phone } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { SALON } from '../../lib/salon';
import { colors, radius, space } from '../../lib/theme';
import { salonTelUrl, whatsappChatUrl } from '../../lib/whatsapp';
import { WhatsAppIcon } from '../icons';
import { ListGroup, ListRow } from '../ui/List';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Text } from '../ui/Text';
import { SalonMap } from './SalonMap';
import { SectionHeader } from './SectionHeader';

/*
  «الصالون», the end of الرئيسية (the website's «الصالون» and SalonLocation, with the footer's links): one line about
  the salon, the map as a card (still; a tap opens it in Maps, as «افتح في خرائط جوجل»), then the ways to reach it as
  a grouped list: the address, WhatsApp, a call, Instagram. The credit line is in حسابي.
*/
export function SalonSection() {
  const margin = useScreenMargin();
  const place = SALON.address ?? SALON.city;
  const openMap = SALON.mapUrl ? () => Linking.openURL(SALON.mapUrl!) : undefined;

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
          accessibilityHint="افتح في الخرائط"
          style={styles.map}
        >
          <SalonMap lat={SALON.geo.lat} lng={SALON.geo.lng} title={SALON.name} />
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
          accessibilityHint="افتح في الخرائط"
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
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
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
