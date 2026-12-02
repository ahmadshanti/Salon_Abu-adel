import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DELETE_MESSAGES, deleteAccount, type DeleteError } from '../../lib/api';
import { colors, radius, space, text } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

/*
  «احذف حسابي» (the App Store's in-app account deletion, guideline 5.1.1(v)): a confirm sheet, then
  POST /api/mobile/account/delete (lib/api.ts), which cancels the coming bookings, deletes the account and its data,
  and signs out on this phone. Staff and an account in the debt book are refused: «تواصل مع الصالون».
  The website has no deletion page yet, so the words are the app's own. D6: opened from the red «حذف الحساب» row in
  حسابي; the sheet is the app's bottom sheet, the delete is red text (never a red fill).
*/

export function DeleteAccount({
  open,
  onClose,
  upcoming,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  upcoming: number;
  onDeleted: (bookingsCancelled: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DeleteError | null>(null);

  const close = () => {
    if (busy) return;
    onClose();
    setError(null);
  };

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await deleteAccount();
    setBusy(false);
    if (r.ok) {
      onClose();
      onDeleted(r.bookingsCancelled);
      return;
    }
    setError(r.error);
  }

  const message = error ? DELETE_MESSAGES[error] : null;

  return (
    <Sheet
      visible={open}
      onClose={close}
      title="تحذف حسابك؟"
      dismissible={!busy}
      footer={
        <>
          <Button
            title={busy ? 'جارٍ الحذف…' : 'احذف حسابي نهائياً'}
            variant="plain"
            destructive
            block
            onPress={confirm}
            disabled={busy}
            loading={busy}
            haptic="warning"
          />
          <Button title="لا، أبقِ حسابي" variant="secondary" block onPress={close} disabled={busy} />
        </>
      }
    >
      <View style={styles.points}>
        <Point>يُحذف حسابك وبياناتك المحفوظة (الاسم والمنطقة ورقم الجوال وكلمة المرور) نهائياً.</Point>
        {upcoming > 0 && <Point>{upcoming === 1 ? 'موعدك القادم يُلغى معه.' : `مواعيدك القادمة (${upcoming}) تُلغى معه.`}</Point>}
        <Point>طلباتك ومواعيدك السابقة تبقى في سجلّ الصالون، بلا حساب مرتبط بها.</Point>
        <Point>لا يمكن استرجاع الحساب، لكن تقدر تنشئ حساباً جديداً في أي وقت.</Point>
      </View>

      {message && (
        <Notice
          contact={message.contact ? 'تواصل مع الصالون' : undefined}
          action={
            error === 'sign_in'
              ? {
                  label: 'ادخل',
                  onPress: () => {
                    onClose();
                    setError(null);
                    router.push('/sign-in');
                  },
                }
              : undefined
          }
        >
          {message.text}
        </Notice>
      )}
    </Sheet>
  );
}

function Point({ children }: { children: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.dot} />
      <Text variant="callout" style={styles.pointText}>
        {children}
      </Text>
    </View>
  );
}

/** The bullet's size: a drawing measure, not a spacing step. */
const DOT = 6;

const styles = StyleSheet.create({
  points: { gap: space[3] },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  dot: {
    width: DOT,
    height: DOT,
    marginTop: (text.callout.lineHeight - DOT) / 2,
    borderRadius: radius.pill,
    backgroundColor: colors.inkMuted,
  },
  pointText: { flex: 1 },
});
