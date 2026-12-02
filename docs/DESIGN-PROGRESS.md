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
| 2. D5 booking flow | not started | |
| 3. D6 account and sign-in | not started | |
| 4. Reminders | not started | |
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

## Decisions to confirm

- Wishlist notices are toasts (the website's bottom status line has a «سجّل دخول» link inside; a toast can't hold a
  link, so the hint says it in words). The merge-limit notice is a toast without the «افتح المفضلة» link.

## iPhone test checklist

(Written at the end.)

## Left undone

(Written at the end.)
