# Design pass: progress log

The owner is away and asked (2026-12-02) for the rest of the design pass to be done **without stopping for tests**, in
this order, one commit per step pushed to `origin master`. A fresh session reads this file and continues from the first
step that is not done. The brief is `docs/DESIGN-BRIEF.md`; today's instructions are summarised just below.

## The instructions (2026-12-02, after D4 was approved on the iPhone)

1. **Wishlist without an account (D4 fix):** a device-only list for signed-out visitors, exactly like the website
   (`../Adli/src/components/wishlist/wishlist-store.ts` + `WishlistSync`): the heart never asks to sign in; on sign-in the
   device list is merged into the account the website's way (wishlist_merge, then my_wishlist_ids); same limits (200).
2. **D5 booking as a guided flow** (brief § D5): one decision per screen inside احجز, thin progress bar + back chevron,
   BottomBar with the running summary and «التالي» / red «أكّد الحجز», selection haptics, times grouped «الظهر» /
   «المساء», «ما لقيت وقت بناسبك؟» row, success screen with a check animation and «تم». A home service card opens احجز
   with that service chosen and goes straight to the next step. Sign-in from the review returns to the review with every
   choice kept. Booking logic, idempotency keys and messages unchanged.
3. **D6 account and sign-in** (brief § D6): signed-in حسابي with profile card and grouped lists («مواعيدي» with the coming
   booking on top, «المفضلة» grid, «بياناتي», «كلمة المرور», «التذكير بالمواعيد», «تواصل مع الصالون», «خروج»), «حذف
   الحساب» alone in red text, credit line in caption size. Signed-out حسابي without a card border. Sign-in / sign-up as
   full-height sheets, prefix as a SegmentedControl attached to the number field, the main button pinned above the
   keyboard, plain buttons not underlined links. Restyle the shared form fields (and so the cart's fields).
4. **Reminder 30 minutes before each booking:** local notification only (expo-notifications at its SDK 58 version, with its
   config plugin). «موعدك بعد نص ساعة» + time, barber, service («موعدك الساعة 7:00 مساءً عند أبو عادل · حلاقة كاملة»); a tap
   opens مواعيدي. Permission never at launch: the first successful booking's success screen asks («بدك نذكّرك قبل موعدك
   بنص ساعة؟» «ذكّرني» / «لا شكراً»), remembered; a switch row «التذكير بالمواعيد» in حسابي (denied → explain + open
   Settings). Schedule on booking; reconcile on every app start and every مواعيدي load with the account's coming bookings
   (add missing, move rescheduled, cancel cancelled); cancel all on «خروج» and after deletion; none if under 30 minutes
   away; a two-service booking gets one reminder for the first part. Salon time via the website's `dates.ts` formatters.
5. **D7 polish** (brief § D7 checklist); remove the old website tokens from `lib/theme.ts` and unused components; list what
   still looks like a website.

Rules: logic (booking, ordering, sign-in, deletion) stays as it is, except the additive reminder hooks; never change
`../Adli`; npm / npx / git only inside Salon_Abu-adel; theme tokens only; logo only from brand files; red only for
booking; Expo Go SDK 58 libraries. Every step: `npx tsc --noEmit`, `npx expo export --platform ios`, web screenshots in
`design-review/<step>/` (gitignored), `npx expo start --web --no-dev --minify --clear` for anything that moves. Decide
instead of asking; write each such choice under «Decisions to confirm».

## Status

| Step | State | Commit |
| --- | --- | --- |
| D1 foundations | done, approved | 8556724 |
| D2 launch | done, approved | 556be69 |
| D3 home (+ fixes) | done, approved | 736cce3, e9dc2dd |
| D4 products, product page, cart | done, approved | 818872a |
| 1. Wishlist without an account | done | see git log «Wishlist without an account» |
| 2. D5 booking flow | done | see git log «D5: booking as a guided flow» |
| 3. D6 account and sign-in | done | see git log «D6: account and sign-in» |
| 4. Reminders | done | see git log «Reminders 30 minutes before each booking» |
| 5. D7 polish | not started | |

## Step notes

### 1. Wishlist without an account

`lib/wishlist-store.ts` is now the website's store: signed out, hearts save to AsyncStorage (`adli-wishlist`, `{v:1,
ids}`, newest first, 200 max) and never open sign-in; the first guest heart shows the website's hint once
(`adli-wishlist-hint`). On sign-in (and at each launch while signed in) the phone's list goes through `wishlist_merge`,
the phone's copy is cleared, then `my_wishlist_ids` is the list; a heart tapped during the sync wins over the answer.
Sign-out returns to the (now empty) phone list, as on the website. `useWishlist()` is exported for the المفضلة grid (D6).
Checked on web: a signed-out heart fills, shows the hint, is stored, and is still filled after a reload.
Test on the iPhone: heart signed out (no sign-in sheet), close and reopen the app (still filled); then, once the mobile
API is live, sign in and see the hearts saved as a guest stay filled (merged into the account).

### 2. D5 booking as a guided flow

`components/booking/BookingFlow.tsx` keeps every piece of logic as it was (idempotency key, availability fetch, the
choose* handlers, `submit`, every message) and only changes how it is shown: steps «الخدمة» → «الحلاق» (skipped when the
salon has one barber) → «اليوم والوقت» → «المراجعة», one per screen, with a thin green progress bar under the NavBar, a
back chevron after the first step, and a BottomBar that carries the running summary and «التالي» (disabled until the
step is chosen), then the red «أكّد الحجز» (or «سجّل الدخول للحجز» signed out) on the review. Times are grouped
«الظهر» / «المساء»; the «ما لقيت وقت بناسبك؟» row opens WhatsApp with the same text as before. Success: the new
`components/booking/SuccessCheck.tsx` (a green disc springs in, the check draws itself; still under Reduce Motion), the
details, a plain «مواعيدي», «تم» in the BottomBar, and a slot (`afterBooking`) for step 4's reminder card. Errors are
the new `components/ui/Notice.tsx` cards. A home service card opens احجز with `?service=<id>` and lands on the next step.
Sign-in from the review is the same modal as before; the flow stays mounted under it, so every choice is kept.
Checked: type check, iOS bundle, web screenshots (`design-review/D5/`), no page errors.
Test on the iPhone: tap a service card on الرئيسية (lands on الحلاق with it chosen); next / back with the chevron (choices
kept); the time step grouped and the WhatsApp row; the review signed out → «سجّل الدخول للحجز» → sign in → back on the
review with everything kept; then (needs the mobile API) «أكّد الحجز» → the check animation → «تم» returns to الرئيسية.

### 3. D6 account and sign-in

حسابي signed in (`app/(tabs)/account.tsx`): the name as the large title; a profile card (initial in a green circle,
name, number, «تعديل»); «مواعيدي» (`components/account/MyBookings.tsx`: the coming booking as a card with «ألغِ الموعد أو
غيّر وقته», the history as list rows, the first 3 then «السجل كله»); «المفضلة» (`components/account/WishlistGrid.tsx`:
the first 4 saved products as the shelf's cards, then «كل المفضلة (n)» → new screen `app/wishlist.tsx`); grouped rows
«بياناتي» and «كلمة المرور» (each opens a bottom sheet with the unchanged form), «تواصل مع الصالون» (WhatsApp), «خروج»;
«حذف الحساب» alone in red text (opens the delete sheet, now the app's bottom sheet); the credit in caption size.
Signed out: the seal, the line, «ادخل» (green), «أنشئ حساباً» (secondary), «نسيت كلمة المرور؟» (plain), and the
phone's «المفضلة» when it has something. Sign-in / sign-up (`app/sign-in.tsx`): full-height sheet, × at the top, a large
title, no card; the main button pinned at the bottom (rides on the keyboard); plain buttons. Fields
(`components/TextField.tsx`, `components/PhoneField.tsx`): white, rounded, green border while typing, oud when wrong;
the prefix is a SegmentedControl inside the number field — this restyles the cart's, the booking review's and
بياناتي's fields too. Cancel / reschedule keeps its page sheet, rebuilt with the kit (days and times as on احجز, cancel
as red text, the move's confirm red). No logic changed (ProfileForm only reports what it saved, for the card).
Web fix: sheets now set `direction: 'rtl'` (on the web a modal sits outside the app's RTL root; on iOS forcesRTL
already did this, so nothing changes there).
Checked: type check, iOS bundle, web screenshots (`design-review/D6/`; signed-in حسابي from a temporary preview with
sample data, removed before the commit), no page errors.
Test on the iPhone: حسابي signed out (seal, buttons, a hearted product shows under «المفضلة»); «ادخل» → the sheet, the
button stays on the keyboard while typing, «أنشئ حساباً» switches; sign-up's prefix control and the number in one
field; the cart's fields. Needs the mobile API: sign in → the name as title, the card, مواعيدي, المفضلة (4 + «كل
المفضلة»), «بياناتي» sheet saves and the card updates, «كلمة المرور» sheet, «ألغِ الموعد أو غيّر وقته» sheet, «خروج»,
«حذف الحساب» sheet.

### 4. Reminders 30 minutes before each booking

`expo-notifications` ~58.1.11 (`npx expo install`), config plugin in app.json with `enableRemoteNotifications: false`
(local only: no push entitlement). Everything is in `lib/reminders.ts`: started in `app/_layout.tsx` (reads the saved
answer `adli-reminders` and iOS's permission; never asks); a tap opens حسابي (`components/ReminderTaps.tsx`, also
when the tap started the app). Title «موعدك بعد نص ساعة», body «موعدك الساعة 7:00 مساءً عند أبو عادل · حلاقة كاملة»
from the website's formatters (`formatSlot` → dates.ts / salon.ts, salon time). One reminder per booking, identifier
`booking-<code>`; a pair gets one, for the first part; none under 30 minutes away.
Hooks (all additive): the booking's success screen (`components/booking/ReminderCard.tsx` through BookingFlow's
`afterBooking` slot: the question the first time, then «بنذكّرك قبل موعدك بنص ساعة.» when on); `onBooked` schedules
it at once when already on; every «مواعيدي» load reconciles with the rows it just loaded; launch, sign-in and the
switch reconcile from `getMyBookings`; «خروج», deletion and any sign-out (auth listener) cancel all; coming back from
Settings re-reads the permission. Reconcile = add missing, cancel and re-add when the time or words changed
(reschedule, another barber), cancel what is no longer coming (cancelled on the site too).
حسابي: «التذكير بالمواعيد» row with a switch (first switch-on shows iOS's prompt); permission off in iOS → the row says
so and opens Settings. The web has no local notifications: all of it is off there (row and card hidden).
Checked: type check, iOS bundle (plugin resolves; no aps-environment), the card on web via a temporary bypass (removed).
Not checkable here: the notification itself (needs the phone and a real booking).
Test on the iPhone (needs the mobile API for a real booking): book a time more than 30 minutes away → the card →
«ذكّرني» → iOS's prompt → allow → «بنذكّرك…»; to see one fire soon, book the earliest free time ~35 minutes ahead and
wait; tap it → حسابي. Then: cancel that booking on the website, open مواعيدي (the reminder is gone); move a booking
(the reminder moves); «خروج» (none left); turn the switch off/on; deny in iOS Settings → the row explains and opens
Settings. Expo Go note: local notifications work in Expo Go on iOS; they show as from Expo Go.

## Decisions to confirm

- Wishlist notices are toasts (the website's bottom status line has a «سجّل دخول» link inside; a toast can't hold a
  link, so the hint says it in words). The merge-limit notice is a toast without the «افتح المفضلة» link.
- D5: «الظهر» is before 5:00 pm salon time, «المساء» 5:00 pm on (and after midnight, for late slots).
- D5: «تم» starts a fresh flow and goes to الرئيسية; the success screen also keeps a plain «مواعيدي» button.
- D5: «أضف إلى التقويم» (mentioned in the brief) is left out: it needs expo-calendar and a calendar permission, which is
  more than the brief's success screen asks for. Easy to add later.
- D5: a booking refused because the time was just taken returns to the time step and shows the message there.
- D5: a home service card always starts a new flow with that service (any half-done flow is replaced).
- D5: the old header (shears picture and intro) is gone; the intro line sits on the service step.
- D6: sign-in keeps one number field without the prefix control: the website's (and the mobile API's) sign-in finds
  the account by either prefix, so asking for one would add a step the logic doesn't need. Sign-up, the cart, the
  booking review and بياناتي have the prefix control.
- D6: «بياناتي» and «كلمة المرور» open as bottom sheets over حسابي (not pushed screens).
- D6: «مواعيدي» shows the last 3 past bookings, then «السجل كله (n)» opens the rest in place.
- D6: «المفضلة» shows 4 cards, then «كل المفضلة (n)» opens a new full screen (`app/wishlist.tsx`); empty: one line
  and «تصفّح المنتجات».
- D6: signed out, حسابي also shows the phone's «المفضلة» when it has something (otherwise a guest's hearts have no
  place to be seen in the app; the website has /wishlist for guests).
- D6: the cancel trigger on the booking card reads «ألغِ الموعد أو غيّر وقته» (plain green), since the sheet offers
  moving first; the cancels inside it are red text.
- D6: the delete confirm is red text («احذف حسابي نهائياً») over a secondary «لا، أبقِ حسابي» (never a red fill).
- D6: «التذكير بالمواعيد» comes with step 4.
- Reminders: «ذكّرني» followed by «Don't Allow» in iOS's prompt still counts as a yes in the app (so turning
  notifications on in Settings is enough); the row in حسابي then explains and opens Settings.
- Reminders: the card is not shown for a booking under 30 minutes away (there would be no reminder to promise); it
  asks again on the next booking only if never answered.
- Reminders: shown also while the app is open (banner + sound).
- Reminders: the switch row sits first in the group with «تواصل مع الصالون» and «خروج».

## iPhone test checklist

(Written at the end.)

## Left undone

(Written at the end.)
