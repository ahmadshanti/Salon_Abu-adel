# Adli logo files

Traced as vectors from the original logo image (logo.jpg, 1600×1600). A render of adli-logo-square.svg
matches the original to 0.09% of pixels, all on anti-aliased edges. Do not redraw or retype any part of it.

**New colours, 2026-10-25 (Abu Adel's decision, «adli-design-1»):** the colour files changed their `fill` values only,
#0B300F → #3E7A5A (the green) and #F5F5DB → #FFFFFF (the seal's disc, the square's ground); not one path changed.
The icons in `icons/` were rendered again from the new adli-seal.svg on white (≈ 7% margin). The original logo.jpg
keeps the old colours, as the reference for the shapes.

| File | What | Use |
|---|---|---|
| adli-logo.svg | Full logo: seal + "ADLI ▯ عدلي" lockup, green on transparent (seal disc white) | Light backgrounds, about |
| adli-logo-mono.svg | Full logo, one colour (`currentColor`) | The hero, sign-in pages (green), the footer (white) |
| adli-logo-square.svg | Full logo on a white square | Social avatars, OG base |
| adli-seal.svg | The seal only (two rings + ع), green with a white disc | Header mark, badges, loaders |
| adli-seal-mono.svg | Seal only, `currentColor` | On photos and dark surfaces |
| adli-wordmark.svg | The lockup "ADLI ▯ عدلي", green | Light backgrounds |
| adli-wordmark-mono.svg | Lockup, `currentColor` | Header on wide screens (green) |
| adli-bottle-icon-mono.svg | The perfume bottle from the lockup, `currentColor` | Cart / shop icon, small motif |
| icons/ | favicon.ico (16/32/48), icon-16/32/48/192/512.png, apple-touch-icon.png | App icons, manifest |

Colours: green #3E7A5A, white #FFFFFF (until 2026-10-25: forest #0B300F, cream #F5F5DB, the original's). Mono files
take their colour from CSS `color`: the green (`--accent-ink`) on the page, white on the green band.
Rules: keep clear space of at least the ring width around the seal; seal no smaller than 24px, full logo no smaller
than 120px wide; never stretch, recolour inside the seal, outline, or add effects to the mark itself.
