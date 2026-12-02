import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChangePasswordForm } from '../../components/account/ChangePasswordForm';
import { DeleteAccount } from '../../components/account/DeleteAccount';
import { MyBookings, type BookingsData } from '../../components/account/MyBookings';
import { ProfileForm } from '../../components/account/ProfileForm';
import { BrandMark } from '../../components/brand/BrandMark';
import { shownEmail } from '../../lib/account';
import { getBarbers, getMyBookings, getMyFlag, getMyProfile } from '../../lib/data';
import type { Profile } from '../../lib/queries';
import { signOutLocal, useSession } from '../../lib/session';
import { colors, font, radius, space, TOUCH, type } from '../../lib/theme';
import { forgotPasswordUrl } from '../../lib/whatsapp';

/*
  حسابي, the website's /account in its AuthShell card: «مواعيدي» (cancel and move), «بياناتي», «كلمة المرور», and
  «حذف الحساب» (step 8: the App Store's in-app deletion), «خروج» at the foot. Signed out, the same card offers «ادخل» and «أنشئ حساباً» (the sign-in sheet). The bookings load
  again each time the tab is shown and on pull, so one cancelled on the site is gone when the customer comes back.
  The website's «طلباتي» and «المفضلة» have no app screen yet.
*/

export default function AccountScreen() {
  const { session, loading } = useSession();
  // Just deleted: says so once, then home (the session is already gone).
  const [deleted, setDeleted] = useState<number | null>(null);
  if (deleted !== null) return <Deleted bookingsCancelled={deleted} onDone={() => setDeleted(null)} />;
  if (loading) return <View style={styles.root} />;
  if (!session) return <SignedOut />;
  return <SignedIn key={session.user.id} userId={session.user.id} email={shownEmail(session.user.email)} onDeleted={setDeleted} />;
}

function Deleted({ bookingsCancelled, onDone }: { bookingsCancelled: number; onDone: () => void }) {
  return (
    <Shell title="حُذف حسابك">
      <AppText style={[styles.lede, styles.center]}>
        {bookingsCancelled === 0
          ? 'حذفنا حسابك وبياناتك.'
          : bookingsCancelled === 1
            ? 'حذفنا حسابك وبياناتك، وألغينا موعدك القادم.'
            : `حذفنا حسابك وبياناتك، وألغينا مواعيدك القادمة (${bookingsCancelled}).`}
      </AppText>
      <Button
        variant="primary"
        block
        onPress={() => {
          onDone();
          router.navigate('/');
        }}
      >
        تمام
      </Button>
    </Shell>
  );
}

/** The RLMs keep «&» between the two names. */
const CREDIT = 'تصميم وبرمجة: براء عفانة ‏&‏ أحمد شنطي';

function Shell({ title, children, refresh, scrollRef }: {
  title: string;
  children: ReactNode;
  refresh?: { refreshing: boolean; onRefresh: () => void };
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + space[6] }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          refresh ? (
            <RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} tintColor={colors.accentInk} colors={[colors.accent]} />
          ) : undefined
        }
      >
        <View style={styles.card}>
          <View style={styles.seal}>
            <BrandMark kind="logo" tone="mono" color={colors.accentInk} width={128} label="عدلي" />
          </View>
          <AppText style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          {children}
        </View>
        {/* The credit, word for word (the website's footer), moved here from الرئيسية in the design pass (D3). */}
        <AppText style={styles.credit}>{CREDIT}</AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SignedOut() {
  return (
    <Shell title="حسابي">
      <AppText style={styles.lede}>برقم جوالك وكلمة المرور، لترى مواعيدك وطلباتك ويُملأ الحجز والطلب ببياناتك.</AppText>
      <Button variant="primary" block onPress={() => router.push('/sign-in')}>
        ادخل
      </Button>
      <Button variant="ghost" block onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'up' } })}>
        أنشئ حساباً
      </Button>
      <View style={styles.footer}>
        <Pressable
          onPress={() => Linking.openURL(forgotPasswordUrl(null)).catch(() => {})}
          accessibilityRole="link"
          style={styles.footerLink}
        >
          <AppText style={styles.link}>نسيت كلمة المرور؟</AppText>
        </Pressable>
      </View>
    </Shell>
  );
}

function SignedIn({ userId, email, onDeleted }: { userId: string; email: string | null; onDeleted: (bookingsCancelled: number) => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const passwordY = useRef(0);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [bookings, setBookings] = useState<BookingsData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // The profile once: the form keeps what is being typed while the bookings reload.
  useEffect(() => {
    let live = true;
    getMyProfile(userId).then((p) => {
      if (live) setProfile(p);
    });
    return () => {
      live = false;
    };
  }, [userId]);

  const loadBookings = useCallback(async () => {
    const [rows, flag, barbers] = await Promise.all([getMyBookings(userId), getMyFlag(userId), getBarbers()]);
    setBookings(rows ? { kind: 'ready', rows, flag, barbers, at: new Date() } : { kind: 'error' });
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadBookings();
    setRefreshing(false);
  }

  async function signOut() {
    setLeaving(true);
    await signOutLocal();
    router.navigate('/');
  }

  return (
    <Shell title="حسابي" refresh={{ refreshing, onRefresh }} scrollRef={scroll}>
      {bookings ? (
        <MyBookings data={bookings} onChanged={loadBookings} />
      ) : (
        <ActivityIndicator color={colors.accentInk} style={styles.spinner} />
      )}

      <AppText style={styles.sectionTitle} accessibilityRole="header">
        بياناتي
      </AppText>
      <AppText style={styles.lede}>تُستعمل لملء نموذج الطلب والحجز تلقائياً. لا نشاركها مع أحد.</AppText>
      {profile === undefined ? (
        <ActivityIndicator color={colors.accentInk} style={styles.spinner} />
      ) : (
        <ProfileForm userId={userId} email={email} profile={profile ?? { full_name: null, area: null, phone: null }} />
      )}

      <View onLayout={(e) => (passwordY.current = e.nativeEvent.layout.y)}>
        <AppText style={styles.sectionTitle} accessibilityRole="header">
          كلمة المرور
        </AppText>
      </View>
      <ChangePasswordForm />

      <DeleteAccount upcoming={upcomingCount(bookings)} onDeleted={onDeleted} />

      <View style={styles.footer}>
        <Pressable
          onPress={() => scroll.current?.scrollTo({ y: passwordY.current, animated: true })}
          accessibilityRole="link"
          style={styles.footerLink}
        >
          <AppText style={styles.link}>غيّر كلمة المرور</AppText>
        </Pressable>
        <Pressable onPress={signOut} disabled={leaving} accessibilityRole="button" style={styles.footerLink}>
          <AppText style={[styles.link, styles.signOut]}>خروج</AppText>
        </Pressable>
      </View>
    </Shell>
  );
}

/** Coming bookings (pending or confirmed, not started): the delete sheet says they are cancelled with the account. */
function upcomingCount(data: BookingsData | null) {
  if (data?.kind !== 'ready') return 0;
  const now = Date.now();
  return data.rows.filter((r) => (r.status === 'pending' || r.status === 'confirmed') && new Date(r.starts_at).getTime() > now).length;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  page: { paddingHorizontal: space[4], paddingBottom: space[12] },
  // The website's AuthShell card (as the sign-in sheet's).
  card: {
    gap: space[4],
    paddingVertical: space[8],
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
  },
  seal: { alignItems: 'center', marginBottom: space[2] },
  title: { ...font(700), fontSize: 28, lineHeight: 28 * 1.35, textAlign: 'center' },
  lede: { fontSize: 15, lineHeight: 15 * 1.7, color: colors.inkMuted },
  center: { textAlign: 'center' },
  sectionTitle: {
    ...font(700),
    fontSize: 20,
    lineHeight: 20 * 1.35,
    marginTop: space[4],
    paddingTop: space[6],
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  spinner: { paddingVertical: space[6] },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: space[4],
    marginTop: space[4],
  },
  footerLink: { minHeight: TOUCH, justifyContent: 'center' },
  link: { fontSize: 14, color: colors.accentInk, textDecorationLine: 'underline' },
  signOut: { color: colors.inkMuted },
  credit: { ...type.caption, color: colors.inkMuted, textAlign: 'center', marginTop: space[8] },
});
