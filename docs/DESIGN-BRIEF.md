<!-- The owner's design-pass brief (2026-12-02), kept verbatim so any session can read it. -->

# Design pass: from "website in an app" to a premium native iOS app

All eight steps work. Now the look. I tested every screen on my iPhone: the brand is right (green, Readex Pro, the seal,
red for booking), but the app reads as the website squeezed into a phone. I want it to feel like a top-tier native iOS
app: calm, precise, elegant in every detail, while keeping the Adli identity exactly.

Keep: the colours from `lib/theme.ts` (green `#3E7A5A`, red `#D92D20` only for booking actions), Readex Pro, the logo
files from `../Adli/public/brand` (never redrawn), the Arabic copy from the site, RTL, and every behaviour built in
steps 1 to 8. This pass changes how things look and move, not what they do. Use only libraries that run in Expo Go on
SDK 58 (reanimated, gesture-handler, react-native-svg, expo-image, expo-haptics, expo-blur, expo-linear-gradient), so I
can test each step on my phone.

## What makes it look like a website today (fix all of these)

1. Web-size headings: «الصالون», «الموقع», «كل المنتجات», «احجز موعد» are huge display type. Mobile titles are far smaller.
2. The website's green footer band (big seal, «تواصل», underlined links, the credit line) closes every page. Apps have no
   footers.
3. Underlined text links («نسيت كلمة المرور؟», «واتساب», «أنشئ حساباً»). Apps use buttons and tappable rows.
4. The home page is a landing page: a hero with a giant seal, a headline and two buttons, then alternating grey and white
   sections with rounded "sheet" edges between them.
5. No navigation bar: the product page has no back button and no title; the cart is a tiny bottle floating in a corner,
   overlapping nothing in particular.
6. The product page puts «أضف للطلب» in the middle of the scroll. Apps pin the main action at the bottom.
7. Booking is one long form with five numbered sections on one page.
8. Sign-in and sign-up are bordered cards on a white page, like web forms; the phone prefix is two loose boxes.
9. Everything is static: no press feedback, no haptics, no transitions, no loading skeletons.
10. Inconsistent sizes and spacing between screens (titles, card padding, gaps, radii).

## Principles

- **Type scale (one, everywhere)**, like iOS: large title 30/bold, title 22/semibold, headline 17/semibold, body 16,
  callout 15, footnote 13, caption 12. Line heights tuned for Arabic (taller than Latin). Numbers and prices tabular.
- **Spacing on a 4-pt grid**: 4, 8, 12, 16, 20, 24, 32. Screen side margin 16 (20 on the largest phones). One card
  padding (16). One gap between cards (12).
- **Surfaces**: an off-white ground (from the theme), white cards with a hairline border or a very soft shadow, never
  both. Radii: 12 for cards and inputs, 16 for sheets and large media, full for pills.
- **Native patterns**: a navigation header with a large title that collapses to a small centred title on scroll; a back
  chevron on pushed screens; inset grouped lists for settings-like content; bottom sheets for short tasks; a sticky
  bottom action bar (blurred background, safe area) for the main action of a screen.
- **Motion with restraint**: press feedback on every tappable (scale 0.97 + opacity), spring transitions, list items
  fading in once, skeletons instead of spinners. Light haptics on selection, success haptic on a completed booking or
  order, warning haptic on errors. Respect "Reduce Motion".
- **Touch**: every target at least 44 pt. Keyboard-aware forms; the primary button stays reachable above the keyboard.
- **Red stays rare**: only the booking actions. Everything else green, ink or grey.

## Work in this order, and stop after each part for my test on the iPhone

### D1. Foundations

Rework `lib/theme.ts` into the scale above (keep the brand colours). Build the shared components and use only them from
now on: `Screen` (safe areas, ground colour), `LargeHeader` (collapsing large title, optional back and trailing actions),
`Text` variants for the scale, `Button` (primary green, booking red, secondary outline, plain), `PressableScale`,
`Card`, `ListGroup` + `ListRow` (icon, title, value, chevron), `Chip`, `SegmentedControl`, `BottomBar`, `Sheet`,
`Skeleton`, `EmptyState`, `Toast`, `CartButton` (the bottle with its badge, in the header). Restyle the tab bar: white
with a blurred background, a hairline top border, the active tab in green, a light haptic on change. Show me a short
gallery of the components on a hidden dev-only screen, so I can judge them before you use them everywhere.

### D2. Animated launch

The native splash stays as it is (white ground, the seal, no jump). The moment JS loads, the same seal in the same spot
animates into the app: the outer ring draws itself, the «ع» fades and settles, the «عدلي · ADLI» wordmark with the bottle
rises under it, then the whole mark shrinks up and fades as the home screen fades in. About 1.4 seconds in total,
skippable by a tap, and skipped entirely when "Reduce Motion" is on. Animate the real SVG paths from
`../Adli/public/brand` with reanimated and react-native-svg; never a GIF or video.

### D3. Home (الرئيسية)

An app home, not a landing page:
- A compact header: the small seal and «عدلي» at the start, the cart button at the end. The large title is a greeting
  («أهلاً أحمد» when signed in, «أهلاً بك» when not).
- An open-now pill under it («مفتوح الآن · يغلق 11:45 م», green dot), tapping it opens the week's hours in a sheet.
- A hero card: «احجز موعدك» with the next free time today if there is one («أقرب موعد: 2 ظهراً»), and the red action.
  When signed in with a coming booking, the card shows that booking instead (day, time, barber, a «تفاصيل» link to
  مواعيدي).
- «الخدمات»: a horizontal row of service cards (name, minutes, price), tapping one starts booking with it chosen; a
  «الكل» action opens the full price list as a grouped list with the add-ons in their own group.
- «من المتجر»: a horizontal carousel of product cards (offers first), «الكل» goes to المنتجات.
- «الصالون»: one grouped list: the address row (opens Maps), واتساب, اتصل, إنستغرام, each with its icon and a chevron.
- No footer. The credit line moves to حسابي, at the very bottom, in caption size.

### D4. Products, product page, cart

- المنتجات: the large title collapses on scroll; the category chips stick under the header; a two-column grid with one
  card style (image on the light stage, then price, name, size; the add button as a small round icon button in green, not
  a black square). Skeleton cards while loading. Pull to refresh.
- Product page: pushed with a back chevron and the cart button in the header; edge-to-edge image gallery with page dots
  and a pinch-free tap to view full screen; name, size, description; options as a `SegmentedControl` or chips; the
  delivery and exchange note as a quiet `ListGroup`. A `BottomBar` pinned at the bottom with the price (and the struck
  old price) on one side and «أضف للطلب» on the other; adding plays the success haptic and pulses the cart badge.
- Cart: a full-height sheet with a grabber; items as rows with a thumbnail, name, size, a compact stepper and the line
  price; swipe a row to remove it; an empty state with the seal. The details (name, area, phone) below the items; the
  total and «أرسل الطلب على واتساب» pinned in a `BottomBar` above the keyboard.

### D5. Booking as a guided flow

Turn the long page into a flow inside the احجز tab, one decision per screen, with a thin progress bar in the header and a
back chevron:
1. الخدمة (with the optional second service as a quiet second section on the same screen),
2. الحلاق (skipped when there is one),
3. اليوم والوقت on one screen: the horizontal day strip on top, the free times as a three-column grid of chips under it,
   grouped by «الظهر» / «المساء»,
4. المراجعة: a summary card (services, barber, day, time, minutes, total) and «بياناتك» from the account with «تعديل».
A `BottomBar` on every screen carries the running summary and the action («التالي», then the red «أكّد الحجز» on the
review). Selection haptics on every choice. After booking: a success screen with a check animation, the booking's
details, «أضف إلى التقويم» if it's simple with expo-calendar in Expo Go (else leave it out) and «تم».
The «ما لقيت وقت بناسبك؟» WhatsApp help becomes a quiet row under the time grid.

### D6. Account and sign-in

- حسابي signed in: a large title with the name; a profile card (initial in a green circle, name, phone); then grouped
  lists: «مواعيدي» (the coming one shown as a card on top, the history as rows), «بياناتي», «كلمة المرور», «تواصل مع
  الصالون», «خروج»; then «حذف الحساب» alone in its own group in red text; then the credit line in caption size.
- حسابي signed out: the seal, one line about what an account gives, «ادخل» (green) and «أنشئ حساباً» (secondary), no card
  border.
- Sign-in and sign-up as full-height sheets with a large title, no bordered card, the phone prefix as a
  `SegmentedControl` («+970» / «+972») attached to the number field, the primary button pinned above the keyboard,
  «نسيت كلمة المرور؟» and «أنشئ حساباً» as plain buttons, not underlined links.
- Cancel, reschedule and delete keep their sheets, restyled with the new components.

### D7. Polish

Go over every screen against this list: one type scale, one spacing system, aligned edges, consistent radii, no
hard-coded colours, every tappable with press feedback and a 44-pt target, skeletons for every load, an empty state and
an error state with a retry for every list, haptics as above, VoiceOver labels on icon-only buttons, and no layout jump
when data arrives. Then send me a short list of anything you think still looks like a website.

## Rules

- One part per step, commit and push after each, and stop for my test.
- Take phone-width screenshots of every screen you changed and put them in `design-review/` (not committed), so I can
  compare before and after.
- Never change booking, order, sign-in or deletion logic in this pass. If a design needs a logic change, stop and ask me.
