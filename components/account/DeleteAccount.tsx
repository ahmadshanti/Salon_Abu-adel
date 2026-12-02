import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DELETE_MESSAGES, deleteAccount, type DeleteError } from '../../lib/api';
import { colors, font, radius, space, TOUCH } from '../../lib/theme';
import { Alert } from '../Alert';
import { AppText } from '../AppText';
import { Button } from '../Button';

/*
  «احذف حسابي» (the App Store's in-app account deletion, guideline 5.1.1(v)): a confirm sheet, then
  POST /api/mobile/account/delete (lib/api.ts), which cancels the coming bookings, deletes the account and its data,
  and signs out on this phone. Staff and an account in the debt book are refused: «تواصل مع الصالون».
  The website has no deletion page yet, so the words are the app's own.
*/

export function DeleteAccount({ upcoming, onDeleted }: { upcoming: number; onDeleted: (bookingsCancelled: number) => void }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DeleteError | null>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setError(null);
  };

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await deleteAccount();
    setBusy(false);
    if (r.ok) {
      setOpen(false);
      onDeleted(r.bookingsCancelled);
      return;
    }
    setError(r.error);
  }

  const message = error ? DELETE_MESSAGES[error] : null;

  return (
    <View style={styles.section}>
      <AppText style={styles.sectionTitle} accessibilityRole="header">
        حذف الحساب
      </AppText>
      <AppText style={styles.lede}>يُحذف حسابك وبياناتك نهائياً، ولا يمكن استرجاعه.</AppText>
      <Button variant="danger" block onPress={() => setOpen(true)}>
        احذف حسابي
      </Button>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <AppText style={styles.title} accessibilityRole="header">
              تحذف حسابك؟
            </AppText>
            <Pressable
              onPress={close}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
            >
              <AppText style={styles.closeText}>×</AppText>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space[8] }]}>
            <View style={styles.points}>
              <Point>يُحذف حسابك وبياناتك المحفوظة (الاسم والمنطقة ورقم الجوال وكلمة المرور) نهائياً.</Point>
              {upcoming > 0 && (
                <Point>{upcoming === 1 ? 'موعدك القادم يُلغى معه.' : `مواعيدك القادمة (${upcoming}) تُلغى معه.`}</Point>
              )}
              <Point>طلباتك ومواعيدك السابقة تبقى في سجلّ الصالون، بلا حساب مرتبط بها.</Point>
              <Point>لا يمكن استرجاع الحساب، لكن تقدر تنشئ حساباً جديداً في أي وقت.</Point>
            </View>

            {message && (
              <Alert
                contact={message.contact ? 'تواصل مع الصالون' : undefined}
                action={
                  error === 'sign_in'
                    ? {
                        label: 'ادخل',
                        onPress: () => {
                          setOpen(false);
                          router.push('/sign-in');
                        },
                      }
                    : undefined
                }
              >
                {message.text}
              </Alert>
            )}

            <View style={styles.actions}>
              <Button variant="danger" block onPress={confirm} disabled={busy}>
                {busy ? 'جارٍ الحذف…' : 'احذف حسابي نهائياً'}
              </Button>
              <Button variant="ghost" block onPress={close} disabled={busy}>
                لا، أبقِ حسابي
              </Button>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Point({ children }: { children: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.dot} />
      <AppText style={styles.pointText}>{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[4] },
  sectionTitle: {
    ...font(700),
    fontSize: 20,
    lineHeight: 20 * 1.35,
    marginTop: space[4],
    paddingTop: space[6],
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  lede: { fontSize: 15, lineHeight: 15 * 1.7, color: colors.inkMuted },
  sheet: { flex: 1, backgroundColor: colors.ground },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    paddingTop: space[4],
    paddingBottom: space[3],
    paddingHorizontal: space[6],
  },
  title: { ...font(700), fontSize: 20, lineHeight: 20 * 1.35, flex: 1 },
  close: { width: TOUCH, height: TOUCH, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  closePressed: { backgroundColor: colors.surfaceSunk },
  closeText: { fontSize: 28, lineHeight: 32, color: colors.inkMuted, textAlign: 'center' },
  body: { paddingHorizontal: space[6], gap: space[6] },
  points: { gap: space[3] },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  dot: { width: 6, height: 6, marginTop: (15 * 1.7 - 6) / 2, borderRadius: radius.pill, backgroundColor: colors.inkMuted },
  pointText: { flex: 1, fontSize: 15, lineHeight: 15 * 1.7 },
  actions: { gap: space[3] },
});
