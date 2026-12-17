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

## Summary (2026-12-03): everything asked is done

All five steps are built, checked (type check, iOS bundle, phone-width web screenshots, the production web build) and
pushed, one commit each. Nothing has been tried on an iPhone since D4; the checklist below is in the order to test.
What could not be checked here: anything that needs the website's mobile API to be live (signing in, booking,
ordering, the wishlist sync, a reminder from a real booking, deletion), and a notification actually firing.

1. **Wishlist without an account** (c8f9da5): hearts work signed out (saved on the phone), merged into the account on
   sign-in, the website's way and limits.
2. **D5, booking as a guided flow** (95acfb8): one decision per screen, progress bar, back chevron, BottomBar summary
   with «التالي» / red «أكّد الحجز», times grouped «الظهر» / «المساء», the WhatsApp row, the success check, home service
   cards open the flow with the service chosen. Booking logic untouched.
3. **D6, account and sign-in** (e4dbd1d): حسابي as a profile card and grouped lists, مواعيدي, المفضلة grid (+ a full
   المفضلة screen), بياناتي / كلمة المرور sheets, red «حذف الحساب» row; signed-out حسابي without a card; sign-in /
   sign-up as full-height sheets with the button pinned above the keyboard; the prefix as a segmented control inside
   the number field (cart and booking fields restyled too); cancel / reschedule and delete sheets on the UI kit.
4. **Reminders** (20f0b94): a local notification 30 minutes before each booking, asked on the first booking's success
   screen, a switch in حسابي, kept in step with the account's bookings (website ones too), cancelled on sign-out and
   deletion; a tap opens حسابي.
5. **D7, polish** («D7: polish»): the checklist pass below, the website's old tokens and seven unused components
   removed, the list of what still looks like a website.

## Fixes after the iPhone test (2026-12-03)

1. **Prices clipped at the top** (cards in المنتجات and the home rails). Readex Pro's own line is 1.25× its size, and
   D7 had set the card price to 22 pt on a 26-pt line, so iOS cut the digits' tops. Fixed in the scale: a new `price`
   step (22 pt bold on 34 pt, about 1.55×), a development check that every step is at least 1.3× (1.45× from 20 pt),
   no screen-level line-height overrides. The card's fixed text height is now worked out from its lines
   (CARD_BODY = 142, was 140) instead of squeezing the price. Every large number checked: the card and rail prices,
   the product page price and the cart total (`price`), the booking BottomBar summary (`headline` 17/26), the review
   and success rows (`callout` 15/24), and the success title (`title` 22/32).
2. **A fragment of the large title under «عدلي»** after scrolling الرئيسية. The large title now fades to 0 by the
   time the compact header's hairline starts to show (they used to overlap over the last 16 pt), and it is clipped to
   its own box, so none of its glyphs can paint under the bar. This applies to every large-title screen.
Retest: المنتجات and the home rails (the tops of 150 / 130 / 100), the product page, the cart total, a booking's
summary and review; on الرئيسية scroll slowly past the title and stop at different points.
3. **Prices still clipped after fix 1** (same height in every card; the struck old price, a separate text, was
   whole). The real cause: the big price was one text with smaller nested spans («من», «₪») that carried their own
   line height (D4: 28 inside 24; D7: 18 inside 34). On iOS each run with its own line height gets its own baseline
   shift, which lifts the big digits above the text's own frame, and iOS clips drawing to that frame. The line height
   change of fix 1 kept the mismatch, so it didn't help. Fixed at the cause in `components/ui/Text.tsx`: a nested
   Text now always takes its paragraph's line height (it keeps its own size and weight), so a paragraph can't mix line
   heights anywhere in the app (the cancel sheet's «الوقت الجديد» line had the same mix). The card price is now one
   paragraph (price, then the struck old price as a span), with no baseline-aligned row. Also as asked: no fixed
   height in the card's text block (it sizes to its content; cards in a row are made equal by the row's stretch, the
   name keeps room for two lines), the rails' cards no longer have a fixed height either (only their skeletons use an
   estimate), and only the photo stage clips (the ribbon), not the whole card. Checked on web: every 22-pt price on
   المنتجات, الرئيسية and the product page has one 34-pt line height with no span differing.
   Retest: the tops of the big prices in المنتجات (with and without a struck old price), the home rails, the product
   page; cards in a row still the same height.
4. **The phone prefix's white indicator covered the number** (it sat outside the control, over the input). The cause
   in `components/ui/SegmentedControl.tsx`: the indicator was placed by `left`/`right` and moved by a `translateX`
   computed for one direction. iOS's forced RTL swaps `left` and `right` but never flips `translateX`, so in the
   left-to-right prefix control the indicator started at the right edge and slid further right, out of the control.
   Now it follows the measured layout: each segment's x and width and the indicator's own resting x (all physical),
   so it slides by the difference, right in RTL and LTR on both iOS and the web; and the track clips
   (`overflow: 'hidden'`), so it can never cover anything beside it. One control serves every use: the phone field
   (sign-up, the cart, the booking review, بياناتي) and the gallery's «الظهر / المساء» (the booking flow's
   «الظهر» / «المساء» are headings, not a control). Checked on web: sign-up, and both directions in the gallery;
   the indicator is under the chosen segment and inside the track after every tap.
   Retest: pick +970 and +972 in sign-up, the cart, the booking review and بياناتي; the number stays fully visible.

## Keeping up with the website (2026-12-17)

1. **«مفتوح الآن» with «مدّد دوام اليوم»**. The pill reads `salon_extensions()` beside `salon_hours`, so an extended
   night says «مفتوح الآن، يغلق 12:30 ليلاً» instead of «مغلق الآن». `openStatus` in `lib/salon.ts` is the website's, with
   its 18 cases in `scripts/open-now-check.mjs` (`npm run check:open-now`). The week and its extensions are set in one
   step and read again each time the app comes back to the front (`lib/home-store.ts`); a read error means no
   extensions, never hidden hours. The hours sheet keeps the fixed week. Checked on web with a faked clock and answer:
   extended, cancelled, extended again, read error. Retest on the iPhone with a real extension from the admin.

## Status

| Step | State | Commit |
| --- | --- | --- |
| D1 foundations | done, approved | 8556724 |
| D2 launch | done, approved | 556be69 |
| D3 home (+ fixes) | done, approved | 736cce3, e9dc2dd |
| D4 products, product page, cart | done, approved | 818872a |
| 1. Wishlist without an account | done | c8f9da5 |
| 2. D5 booking flow | done | 95acfb8 |
| 3. D6 account and sign-in | done | e4dbd1d |
| 4. Reminders | done | 20f0b94 |
| 5. D7 polish | done | see git log «D7: polish» (the last commit of the pass) |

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

### 5. D7 polish

Checked against the brief's D7 checklist, screen by screen (web screenshots of every screen again in
`design-review/D7/`):
- **One type scale, one spacing system, no hard-coded colours:** no font size, line height or colour literal is
  left in a screen (scan of app/ and components/); the last screen-level user of the website's type styles
  (PriceTag) is on the `text` scale. Left as is on purpose: the 2-pt gap between a row's title and subtitle, and the
  ribbon's drawing geometry on the product card.
- **Radii:** cards and fields `radius.md`, sheets `radius.lg`, buttons and chips `radius.pill`; the round × of every
  sheet is now one size (`layout.closeDisc`; the cart's was 32, the rest 30). The photo viewers keep their larger dark
  × over photos.
- **Press feedback, 44-pt targets, haptics:** every press goes through PressableScale / ListRow / Button (scale or
  highlight, the haptic of its kind); small buttons and chips get a hit slop to 44 pt.
- **Skeletons, empty and error states with a retry:** no spinner is left outside a button's loading state; every
  «تعذّر…» has «أعد المحاولة» (home, احجز, المنتجات, product, search, مواعيدي, the times).
- **VoiceOver:** every icon-only button has a label (scan of all Pressable / PressableScale).
- **Layout jumps:** skeletons match their content's size (cards, profile card, مواعيدي card, times).
- **Removed:** the website's `type` styles, `radius.hair`, `shadowGlow`, `shadowPanel`, and the colours only the old
  components used (`accentBright`, `bookBright`, `whatsapp`, `accentWashStrong`) from `lib/theme.ts`; the old
  components `Alert`, `AppText`, `Button`, `Chip`, `Placeholder`, `Curtain`, `OpenNow`; `assets/images/shears.webp`.
  The cart uses the shared `Notice` (its «تواصل مع الصالون» is now a plain button, not an underlined link).
- Kept: `app/gallery.tsx` (the development-only component gallery, a long press on the حسابي tab; never in a
  release build).

**Still looks like a website** (not changed: each is the website's behaviour or would need a logic change):
- Ordering ends in WhatsApp («أرسل الطلب على واتساب»), and «نسيت كلمة المرور؟» opens a WhatsApp chat: a website
  hand-off rather than an in-app flow.
- «سياسة الخصوصية» opens the website in a browser sheet.
- Sign-in is a phone number and a password only: no Sign in with Apple, Face ID or passkeys.
- The green band sections on الرئيسية (the services marquee, the salon block) are the website's look, kept by D3.
- The profile card shows the number as stored (+970599123456), not grouped as iOS would.
- The success screen has no «أضف إلى التقويم» (would need expo-calendar).
- Day only (the website's default); no dark mode.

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
- D7: the card price keeps its tight 26-pt line (the `text.body` line height) inside the `title` size, so the card's
  fixed text height (CARD_BODY) doesn't grow; the cart line's price moved to `callout` (15/24).
- D7: the cart's error «تواصل مع الصالون» is a plain button under the message (was an underlined inline link).

## iPhone test checklist

In this order. ★ = needs the website's mobile API to be live (otherwise skip it and come back).

1. **Launch and home:** the logo draws, الرئيسية as approved; tap a service card → احجز opens on «الحلاق» with that
   service ticked.
2. **احجز, signed out:** pick a service (tick + haptic), «التالي», a barber, «التالي»; days strip, times under «الظهر»
   / «المساء», «ما لقيت وقت بناسبك؟» opens WhatsApp; back chevron keeps the choices; the progress bar fills from the
   right; on «المراجعة» the red «سجّل الدخول للحجز».
3. **Sign-in sheet:** opens full height with «دخول»; type in the number: the «دخول» button rides on the keyboard;
   «نسيت كلمة المرور؟» opens WhatsApp; «أنشئ حساباً» switches to sign-up; the +970 / +972 control inside the number
   field; errors under the fields in the new style; × closes back to the review with every choice kept.
4. **المنتجات, product page, cart** (D4, approved): a quick look that nothing changed except the cart's fields (new
   style, prefix control inside the number field) and the price lines.
5. **Wishlist signed out:** heart a product (no sign-in, a toast the first time), close and reopen the app (still
   hearted), حسابي shows it under «المفضلة».
6. **حسابي signed out:** the seal, the line, «ادخل» green, «أنشئ حساباً» outlined, «نسيت كلمة المرور؟»; the credit.
7. ★ **Sign in** (or sign up): back on the screen that asked; the hearts saved as a guest are still hearted (merged).
8. ★ **حسابي signed in:** your name as the large title, the profile card, «مواعيدي», «المفضلة» (4 cards + «كل المفضلة»
   when more), «بياناتي» sheet (save → the card updates), «كلمة المرور» sheet, «التذكير بالمواعيد» switch (first time:
   iOS's prompt), «تواصل مع الصالون», the red «حذف الحساب» row alone, the credit. Pull to refresh.
9. ★ **Book:** complete the flow → the green check draws itself, «تم تثبيت موعدك» (or «وصل طلب موعدك»), the reminder card
   («ذكّرني» → iOS's prompt → «بنذكّرك قبل موعدك بنص ساعة.»); «تم» → الرئيسية; «مواعيدي» → حسابي with the booking on
   top.
10. ★ **Reminder fires:** book the earliest time about 35 minutes ahead and wait; «موعدك بعد نص ساعة» with the time,
    barber and service; tap → حسابي (also with the app closed).
11. ★ **Reminders follow the account:** move a booking from its card («ألغِ الموعد أو غيّر وقته» → a new time → red
    «غيّر الموعد») and cancel one on the website, then open حسابي: the reminders move / disappear (check in a minute
    or with a booking ~35 minutes away). Turn the switch off and on. In iOS Settings turn notifications off: the row
    explains and opens Settings.
12. ★ **Cancel sheet:** the times in the new style, the cancel buttons as red text.
13. ★ **Order** from the cart (WhatsApp opens with the message), as before.
14. ★ **«خروج»:** back to الرئيسية, حسابي signed out, no reminders left (none fires).
15. ★ **Delete an account** (a test account): «حذف الحساب» → the sheet (red text «احذف حسابي نهائياً», «لا، أبقِ
    حسابي») → «حُذف حسابك» → «تمام»; its reminders are gone.

## Left undone

- Nothing in the five steps was skipped. Not verifiable here: everything marked ★ above and a notification firing
  (no mobile API live, no iPhone).
- «أضف إلى التقويم» on the booking success screen (brief D5): left out, it would add expo-calendar and a calendar
  permission (see Decisions).
- The website's «طلباتي» (orders) still has no app screen; it was not part of this pass.
- Expo Go shows reminders as from Expo Go, with Expo Go's icon; a real build shows the app's.
- `lib/format.ts` imports `SITE_URL` without using it: ported unchanged from the website, so left alone.
