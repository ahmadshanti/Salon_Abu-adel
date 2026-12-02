import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { SALON } from '../lib/salon';
import { band, font, space, TOUCH } from '../lib/theme';
import { salonTelUrl, whatsappChatUrl } from '../lib/whatsapp';
import { AppText } from './AppText';
import { BrandMark } from './brand/BrandMark';

/** The credit, word for word (the website's SiteFooter): the RLMs keep «&» between the two names. */
const CREDIT = 'تصميم وبرمجة: براء عفانة ‏&‏ أحمد شنطي';

/**
 * The green band at the end of الرئيسية, as the website's footer: the full logo large in white, the salon's line, the
 * contact links, then the credit. The hours are on the page above it, so they aren't repeated here.
 */
export function SiteFooter() {
  const links = [
    { label: 'واتساب', url: whatsappChatUrl() },
    { label: 'اتصل بالصالون', url: salonTelUrl() },
    ...(SALON.instagram ? [{ label: 'إنستغرام', url: SALON.instagram }] : []),
  ];
  return (
    <View style={styles.footer}>
      <BrandMark kind="logo" tone="mono" color={band.ink} width={200} label="عدلي" />
      <AppText style={styles.tagline}>
        {SALON.name} ({SALON.owner}) للحلاقة الرجالية والعطور في {SALON.city}
      </AppText>
      <View style={styles.column}>
        <AppText style={styles.heading} accessibilityRole="header">
          تواصل
        </AppText>
        {links.map((l) => (
          <Pressable key={l.label} onPress={() => Linking.openURL(l.url)} accessibilityRole="link" style={styles.link}>
            <AppText style={styles.linkText}>{l.label}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.bottom}>
        <AppText style={styles.credit}>{CREDIT}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexGrow: 1,
    backgroundColor: band.ground,
    paddingHorizontal: space[4],
    paddingTop: space[16],
    paddingBottom: space[8],
    gap: space[6],
    alignItems: 'flex-start',
  },
  tagline: { color: band.inkMuted, fontSize: 15, maxWidth: 320 },
  column: { alignSelf: 'stretch', gap: space[1] },
  heading: { ...font(700), fontSize: 18, color: band.ink, marginBottom: space[1] },
  link: { minHeight: TOUCH, justifyContent: 'center' },
  linkText: { color: band.ink, textDecorationLine: 'underline', textDecorationColor: band.lineStrong },
  bottom: { alignSelf: 'stretch', borderTopWidth: 1, borderColor: band.line, paddingTop: space[4] },
  credit: { color: band.inkMuted, fontSize: 13, lineHeight: 13 * 1.6 },
});
