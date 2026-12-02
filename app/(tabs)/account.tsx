import { router, useFocusEffect } from 'expo-router';
import { Bell, KeyRound, LogOut, MessageCircle, UserRound } from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChangePasswordForm } from '../../components/account/ChangePasswordForm';
import { DeleteAccount } from '../../components/account/DeleteAccount';
import { MyBookings, type BookingsData } from '../../components/account/MyBookings';
import { ProfileForm } from '../../components/account/ProfileForm';
import { WishlistGrid } from '../../components/account/WishlistGrid';
import { BrandMark } from '../../components/brand/BrandMark';
import { Button } from '../../components/ui/Button';
import { LargeHeaderScrollView } from '../../components/ui/LargeHeader';
import { ListGroup, ListRow } from '../../components/ui/List';
import { Screen, useScreenMargin } from '../../components/ui/Screen';
import { Sheet } from '../../components/ui/Sheet';
import { Skeleton } from '../../components/ui/Skeleton';
import { Text } from '../../components/ui/Text';
import { shownEmail } from '../../lib/account';
import { getBarbers, getMyBookings, getMyFlag, getMyProfile } from '../../lib/data';
import type { Profile } from '../../lib/queries';
import { cancelAllReminders, reconcileReminders, supported as remindersSupported, turnRemindersOff, turnRemindersOn, useReminders } from '../../lib/reminders';
import { signOutLocal, useSession } from '../../lib/session';
import { colors, hairline, layout, radius, space, text, ui } from '../../lib/theme';
import { forgotPasswordUrl, whatsappChatUrl } from '../../lib/whatsapp';

/*
  حسابي (D6). Signed in: the name as the large title, a profile card (the initial in a green circle, the name, the
  number), «مواعيدي» (the coming booking as a card on top, the history as rows), «المفضلة» as a grid, then grouped
  rows: «بياناتي» and «كلمة المرور» (each a sheet with the website's form), «التذكير بالمواعيد» (step 4's switch),
  «تواصل مع الصالون», «خروج»; then «حذف
  الحساب» alone in red text (the App Store's in-app deletion, a confirm sheet); then the credit in caption size.
  Signed out: the seal, one line about what an account gives, «ادخل» and «أنشئ حساباً» (the sign-in sheet), and the
  phone's «المفضلة» when it has something. The bookings load again each time the tab is shown and on pull, so one
  cancelled on the site is gone when the customer comes back. The website's «طلباتي» has no app screen yet.
*/

export default function AccountScreen() {
  const { session, loading } = useSession();
  // Just deleted: says so once, then home (the session is already gone).
  const [deleted, setDeleted] = useState<number | null>(null);
  if (deleted !== null) return <Deleted bookingsCancelled={deleted} onDone={() => setDeleted(null)} />;
  if (loading) return <Screen>{null}</Screen>;
  if (!session) return <SignedOut />;
  return <SignedIn key={session.user.id} userId={session.user.id} email={shownEmail(session.user.email)} onDeleted={setDeleted} />;
}

/** The RLMs keep «&» between the two names. */
const CREDIT = 'تصميم وبرمجة: براء عفانة ‏&‏ أحمد شنطي';

/** The credit, word for word (the website's footer), moved here from الرئيسية in the design pass (D3). */
function Credit() {
  return (
    <Text variant="caption" tone="muted" align="center">
      {CREDIT}
    </Text>
  );
}

/** A centred page without a large title: the seal on top (signed out, and after deleting). */
function Centred({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.centred, { paddingTop: insets.top + layout.sectionGap, paddingHorizontal: margin }]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

function Deleted({ bookingsCancelled, onDone }: { bookingsCancelled: number; onDone: () => void }) {
  return (
    <Centred>
      <View style={styles.intro}>
        <BrandMark kind="seal" tone="mono" color={colors.accentInk} width={layout.button + space[6]} label="عدلي" />
        <Text variant="largeTitle" align="center" accessibilityRole="header">
          حُذف حسابك
        </Text>
        <Text variant="callout" tone="muted" align="center">
          {bookingsCancelled === 0
            ? 'حذفنا حسابك وبياناتك.'
            : bookingsCancelled === 1
              ? 'حذفنا حسابك وبياناتك، وألغينا موعدك القادم.'
              : `حذفنا حسابك وبياناتك، وألغينا مواعيدك القادمة (${bookingsCancelled}).`}
        </Text>
      </View>
      <Button
        title="تمام"
        variant="primary"
        size="large"
        block
        onPress={() => {
          onDone();
          router.navigate('/');
        }}
      />
    </Centred>
  );
}

function SignedOut() {
  return (
    <Centred>
      <View style={styles.intro}>
        <BrandMark kind="seal" tone="mono" color={colors.accentInk} width={layout.button + space[6]} label="عدلي" />
        <Text variant="largeTitle" align="center" accessibilityRole="header">
          حسابي
        </Text>
        <Text variant="callout" tone="muted" align="center">
          برقم جوالك وكلمة المرور، لترى مواعيدك وطلباتك ويُملأ الحجز والطلب ببياناتك.
        </Text>
      </View>
      <View style={styles.actions}>
        <Button title="ادخل" variant="primary" size="large" block onPress={() => router.push('/sign-in')} />
        <Button
          title="أنشئ حساباً"
          variant="secondary"
          size="large"
          block
          onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'up' } })}
        />
        <Button title="نسيت كلمة المرور؟" variant="plain" onPress={() => Linking.openURL(forgotPasswordUrl(null)).catch(() => {})} />
      </View>
      <View style={styles.guestWishlist}>
        <WishlistGrid guest />
      </View>
      <Credit />
    </Centred>
  );
}

type Open = 'profile' | 'password' | 'delete' | null;

function SignedIn({ userId, email, onDeleted }: { userId: string; email: string | null; onDeleted: (bookingsCancelled: number) => void }) {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [bookings, setBookings] = useState<BookingsData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState<Open>(null);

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
    // The 30-minute reminders follow the coming bookings, including any made or cancelled on the website (step 4).
    if (rows) void reconcileReminders(rows);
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
    if (leaving) return;
    setLeaving(true);
    await cancelAllReminders();
    await signOutLocal();
    router.navigate('/');
  }

  const name = profile?.full_name?.trim() || null;
  const close = () => setOpen(null);

  return (
    <>
      <LargeHeaderScrollView
        title={name ?? 'حسابي'}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentInk} colors={[colors.accent]} />}
      >
        <ProfileCard profile={profile} email={email} onPress={() => setOpen('profile')} />

        <MyBookings data={bookings} onChanged={loadBookings} />

        <WishlistGrid />

        <ListGroup icons>
          <ListRow
            title="بياناتي"
            subtitle="الاسم والمنطقة ورقم الجوال"
            icon={<UserRound size={18} color={colors.accentInk} strokeWidth={2.25} />}
            onPress={() => setOpen('profile')}
          />
          <ListRow
            title="كلمة المرور"
            icon={<KeyRound size={18} color={colors.accentInk} strokeWidth={2.25} />}
            onPress={() => setOpen('password')}
          />
        </ListGroup>

        <ListGroup icons>
          {remindersSupported && <ReminderRow />}
          <ListRow
            title="تواصل مع الصالون"
            subtitle="واتساب"
            icon={<MessageCircle size={18} color={colors.accentInk} strokeWidth={2.25} />}
            onPress={() => Linking.openURL(whatsappChatUrl()).catch(() => {})}
          />
          <ListRow
            title="خروج"
            icon={<LogOut size={18} color={colors.accentInk} strokeWidth={2.25} />}
            chevron={false}
            onPress={signOut}
          />
        </ListGroup>

        <ListGroup footer="يُحذف حسابك وبياناتك نهائياً، ولا يمكن استرجاعه.">
          <ListRow title="حذف الحساب" destructive chevron={false} haptic="warning" onPress={() => setOpen('delete')} />
        </ListGroup>

        <Credit />
      </LargeHeaderScrollView>

      <Sheet visible={open === 'profile'} onClose={close} title="بياناتي">
        <Text variant="callout" tone="muted">
          تُستعمل لملء نموذج الطلب والحجز تلقائياً. لا نشاركها مع أحد.
        </Text>
        {profile === undefined ? (
          <Skeleton height={layout.button} />
        ) : (
          <ProfileForm
            userId={userId}
            email={email}
            profile={profile ?? { full_name: null, area: null, phone: null }}
            onSaved={setProfile}
          />
        )}
      </Sheet>

      <Sheet visible={open === 'password'} onClose={close} title="كلمة المرور">
        <ChangePasswordForm />
      </Sheet>

      <DeleteAccount
        open={open === 'delete'}
        onClose={close}
        upcoming={upcomingCount(bookings)}
        onDeleted={(n) => {
          void cancelAllReminders();
          onDeleted(n);
        }}
      />
    </>
  );
}

/**
 * «التذكير بالمواعيد»: a switch (iOS's prompt the first time it's turned on). With the permission off in iOS's
 * Settings, the row says so and opens Settings instead.
 */
function ReminderRow() {
  const { choice, permission, loaded } = useReminders();
  const [busy, setBusy] = useState(false);
  const icon = <Bell size={18} color={colors.accentInk} strokeWidth={2.25} />;
  if (permission === 'denied') {
    return (
      <ListRow
        title="التذكير بالمواعيد"
        subtitle="الإشعارات مقفلة لهالتطبيق. افتح الإعدادات وشغّلها."
        icon={icon}
        onPress={() => Linking.openSettings().catch(() => {})}
        accessibilityHint="يفتح إعدادات الآيفون"
      />
    );
  }
  const on = choice === 'on' && permission === 'granted';
  const toggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    if (next) await turnRemindersOn();
    else await turnRemindersOff();
    setBusy(false);
  };
  return (
    <ListRow
      title="التذكير بالمواعيد"
      subtitle="إشعار قبل كل موعد بنص ساعة"
      icon={icon}
      chevron={false}
      haptic="selection"
      onPress={() => void toggle(!on)}
      accessibilityLabel={`التذكير بالمواعيد، ${on ? 'مشغّل' : 'مطفأ'}`}
      trailing={
        <Switch
          value={on}
          disabled={!loaded || busy}
          onValueChange={(v) => void toggle(v)}
          trackColor={{ true: colors.accent, false: colors.lineStrong }}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      }
    />
  );
}

/** The initial in a green circle, the name and the number; a tap opens «بياناتي». */
function ProfileCard({ profile, email, onPress }: { profile: Profile | null | undefined; email: string | null; onPress: () => void }) {
  if (profile === undefined) {
    return (
      <View style={[styles.profile, styles.card]}>
        <Skeleton width={AVATAR} height={AVATAR} round />
        <View style={styles.grow}>
          <Skeleton height={text.headline.fontSize} width="50%" />
          <Skeleton height={text.footnote.fontSize} width="35%" />
        </View>
      </View>
    );
  }
  const name = profile?.full_name?.trim() || null;
  const phone = profile?.phone ?? null;
  return (
    <ListGroup>
      <View style={styles.profile} accessible accessibilityLabel={[name ?? 'حسابي', phone, email].filter(Boolean).join('، ')}>
        <View style={styles.avatar}>
          {name ? (
            <Text variant="title" tone="onAccent" align="center">
              {name.charAt(0)}
            </Text>
          ) : (
            <UserRound size={26} color={colors.onAccent} strokeWidth={2.25} />
          )}
        </View>
        <View style={styles.grow}>
          <Text variant="headline" numberOfLines={1}>
            {name ?? 'بدون اسم'}
          </Text>
          {(phone || email) && (
            <Text variant="footnote" tone="muted" numberOfLines={1} ltr={!!phone} align="start">
              {phone ?? email}
            </Text>
          )}
        </View>
        <Button title="تعديل" variant="plain" size="small" onPress={onPress} accessibilityLabel="عدّل بياناتي" />
      </View>
    </ListGroup>
  );
}

/** Coming bookings (pending or confirmed, not started): the delete sheet says they are cancelled with the account. */
function upcomingCount(data: BookingsData | null) {
  if (data?.kind !== 'ready') return 0;
  const now = Date.now();
  return data.rows.filter((r) => (r.status === 'pending' || r.status === 'confirmed') && new Date(r.starts_at).getTime() > now).length;
}

const AVATAR = layout.button + space[2];

const styles = StyleSheet.create({
  centred: { flexGrow: 1, gap: layout.sectionGap, paddingBottom: layout.sectionGap },
  intro: { alignItems: 'center', gap: space[3] },
  actions: { gap: space[3], alignItems: 'center' },
  guestWishlist: { alignSelf: 'stretch' },
  card: { borderRadius: radius.md, borderWidth: hairline, borderColor: ui.separator, backgroundColor: ui.card },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: layout.cardPadding },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1, minWidth: 0, gap: space[1] },
});
