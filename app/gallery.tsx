import { Redirect } from 'expo-router';
import { Clock, MapPin, Phone, Trash2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { WhatsAppIcon } from '../components/icons';
import { BottomBar } from '../components/ui/BottomBar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { CartButton } from '../components/ui/CartButton';
import { Chip } from '../components/ui/Chip';
import { EmptyState } from '../components/ui/EmptyState';
import { LargeHeaderScrollView } from '../components/ui/LargeHeader';
import { ListGroup, ListRow } from '../components/ui/List';
import { Screen } from '../components/ui/Screen';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Sheet } from '../components/ui/Sheet';
import { Skeleton, SkeletonText } from '../components/ui/Skeleton';
import { Text } from '../components/ui/Text';
import { showToast } from '../components/ui/Toast';
import { haptics } from '../lib/haptics';
import { colors, layout, space, text, type TextVariant } from '../lib/theme';

/*
  Development only (design pass D1): every shared component of components/ui on one screen, to judge them before the
  screens use them. Opened by a long press on the حسابي tab; a release build never shows it.
  The cart badge here shows a made-up count; the real cart is never touched.
*/

const SCALE: { variant: TextVariant; sample: string }[] = [
  { variant: 'largeTitle', sample: 'أهلاً أحمد' },
  { variant: 'title', sample: 'الخدمات' },
  { variant: 'headline', sample: 'قص شعر · 30 دقيقة' },
  { variant: 'body', sample: 'اختر الخدمة والحلاق والوقت. التثبيت فوري.' },
  { variant: 'callout', sample: 'أقرب موعد: 2 ظهراً' },
  { variant: 'footnote', sample: 'تلغي من حسابك حتى ساعتين قبل الموعد.' },
  { variant: 'caption', sample: 'صالون عدلي · قلقيلية' },
];

export default function Gallery() {
  const [chip, setChip] = useState('30');
  const [prefix, setPrefix] = useState<'970' | '972' | null>(null);
  const [part, setPart] = useState<'noon' | 'evening'>('noon');
  const [sheet, setSheet] = useState(false);
  const [bar, setBar] = useState(0);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen>
      <LargeHeaderScrollView title="المكوّنات" back trailing={<CartButton previewCount={count} />} bottomInset={bar}>
        <Section title="الخطوط">
          <Card>
            <View style={styles.stack}>
              {SCALE.map(({ variant, sample }) => (
                <View key={variant} style={styles.scaleRow}>
                  <Text variant={variant} style={styles.flex}>
                    {sample}
                  </Text>
                  <Text variant="caption" tone="muted" tabular>
                    {`${variant} ${text[variant].fontSize}`}
                  </Text>
                </View>
              ))}
              <View style={styles.row}>
                <Text variant="headline" tabular>
                  ₪ 180
                </Text>
                <Text variant="headline" tone="muted" tabular>
                  12:30
                </Text>
                <Text variant="headline" tone="muted" tabular ltr>
                  0599 123 456
                </Text>
              </View>
            </View>
          </Card>
        </Section>

        <Section title="الأزرار">
          <View style={styles.stack}>
            <Button title="أرسل الطلب على واتساب" onPress={() => undefined} block />
            <Button title="احجز موعدك" variant="book" onPress={() => undefined} block />
            <Button title="أنشئ حساباً" variant="secondary" onPress={() => undefined} block />
            <View style={styles.row}>
              <Button title="نسيت كلمة المرور؟" variant="plain" onPress={() => undefined} />
              <Button title="الكل" variant="plain" size="small" onPress={() => undefined} />
              <Button title="تعديل" variant="secondary" size="small" onPress={() => undefined} />
            </View>
            <Button
              title={busy ? 'جارٍ الإرسال…' : 'اضغط لترى الانتظار'}
              loading={busy}
              onPress={() => {
                setBusy(true);
                setTimeout(() => setBusy(false), 1500);
              }}
              block
            />
            <Button title="اختر وقتاً أولاً" disabled onPress={() => undefined} block />
          </View>
        </Section>

        <Section title="البطاقات">
          <Card>
            <Text variant="headline">بطاقة بخط رفيع</Text>
            <Text variant="callout" tone="muted">
              أبيض على أرضية فاتحة، حواف 12، مسافة داخلية 16.
            </Text>
          </Card>
          <Card elevated onPress={() => showToast('ضغطت البطاقة', 'info')} accessibilityLabel="بطاقة بظل خفيف">
            <Text variant="headline">بطاقة بظل خفيف، تُضغط</Text>
            <Text variant="callout" tone="muted">
              ظل ناعم بدل الخط، لا الاثنان معاً.
            </Text>
          </Card>
        </Section>

        <Section title="القوائم">
          <ListGroup title="الصالون" icons>
            <ListRow title="العنوان" value="قلقيلية" icon={<MapPin size={18} color={colors.accentInk} />} onPress={() => undefined} />
            <ListRow title="واتساب" icon={<WhatsAppIcon size={18} color={colors.accentInk} />} onPress={() => undefined} />
            <ListRow title="اتصل" icon={<Phone size={18} color={colors.accentInk} />} onPress={() => undefined} />
            <ListRow title="ساعات العمل" subtitle="مفتوح الآن · يغلق 11:45 م" icon={<Clock size={18} color={colors.accentInk} />} />
          </ListGroup>
          <ListGroup footer="لا يمكن استرجاع الحساب بعد حذفه.">
            <ListRow title="احذف حسابي" destructive chevron={false} onPress={() => undefined} icon={<Trash2 size={18} color={colors.sale} />} />
          </ListGroup>
        </Section>

        <Section title="الاختيارات">
          <View style={styles.wrap}>
            {['15', '30', '45', '60'].map((m) => (
              <Chip key={m} label={`${m} دقيقة`} selected={chip === m} onPress={() => setChip(m)} />
            ))}
            <Chip label="ممتلئ" selected={false} disabled onPress={() => undefined} />
          </View>
          <SegmentedControl
            options={[
              { value: 'noon', label: 'الظهر' },
              { value: 'evening', label: 'المساء' },
            ]}
            value={part}
            onChange={setPart}
            accessibilityLabel="الفترة"
          />
          <SegmentedControl
            ltr
            options={[
              { value: '970', label: '+970' },
              { value: '972', label: '+972' },
            ]}
            value={prefix}
            onChange={setPrefix}
            accessibilityLabel="مقدمة الرقم"
          />
        </Section>

        <Section title="التحميل والفراغ">
          <Card>
            <View style={styles.skeletonRow}>
              <Skeleton width={64} height={64} />
              <View style={styles.flex}>
                <SkeletonText variant="headline" />
                <SkeletonText variant="footnote" lines={2} />
              </View>
            </View>
          </Card>
          <Card padded={false}>
            <EmptyState
              title="ليس عندك موعد قادم"
              message="احجز من تبويب احجز، وسيظهر موعدك هنا."
              action={{ title: 'احجز موعد', onPress: () => undefined, variant: 'book' }}
            />
          </Card>
        </Section>

        <Section title="الإشعارات والاهتزاز">
          <View style={styles.wrap}>
            <Button title="نجاح" variant="secondary" size="small" onPress={() => showToast('أُضيف للطلب')} />
            <Button title="خطأ" variant="secondary" size="small" onPress={() => showToast('تعذّر الاتصال. حاول من جديد.', 'error')} />
            <Button title="اختيار" variant="secondary" size="small" haptic="selection" onPress={() => haptics.selection()} />
          </View>
          <View style={styles.wrap}>
            <Button title="عدّاد السلة +1" variant="secondary" size="small" onPress={() => setCount((n) => n + 1)} />
            <Button title="صفّر العدّاد" variant="plain" size="small" onPress={() => setCount(0)} />
          </View>
          <Button title="افتح لوحة سفلية" variant="secondary" onPress={() => setSheet(true)} block />
        </Section>
      </LargeHeaderScrollView>

      <BottomBar onHeight={setBar}>
        <View style={styles.flex}>
          <Text variant="footnote" tone="muted">
            المجموع
          </Text>
          <Text variant="headline" tabular>
            ₪ 180
          </Text>
        </View>
        <Button title="أكّد الحجز" variant="book" onPress={() => showToast('تم الحجز')} />
      </BottomBar>

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="بدك تغيّر الوقت؟"
        footer={<Button title="غيّر الموعد" variant="book" onPress={() => setSheet(false)} block />}
      >
        <Text variant="callout" tone="muted">
          اسحب اللوحة لتحت، أو اضغط خارجها، لتغلقها.
        </Text>
        <View style={styles.wrap}>
          {['1 ظهراً', '1:30 ظهراً', '2 ظهراً', '6 مساءً', '6:30 مساءً', '7 مساءً'].map((t) => (
            <Chip key={t} label={t} selected={t === '2 ظهراً'} onPress={() => undefined} />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: layout.cardGap },
  stack: { gap: layout.cardGap },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  scaleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space[3] },
  skeletonRow: { flexDirection: 'row', gap: space[3], alignItems: 'center' },
  flex: { flex: 1 },
});
