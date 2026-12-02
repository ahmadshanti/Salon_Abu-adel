import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { BRAND_SVGS } from './svgs';

/*
  The Adli logo, the website's BrandMark: only the files from public/brand/ (assets/brand/, as strings in svgs.ts),
  never redrawn or retyped. tone="color": the file as it is (green, the seal's disc white). tone="mono": the -mono
  file in one colour (`color`: accentInk on the page, white on the green band). The bottle (the cart) has a mono
  file only, so it is always drawn mono.
  Give width or height; the other follows the file's viewBox. Minimums: seal 24px, full logo 120px wide.
  Never stretch, recolour inside the seal, outline, shadow or animate the mark. The one exception is the website's own:
  the logo drawing itself from its file's paths (DrawnLogo.tsx, the launch), which ends as the logo exactly.
*/

type Props = {
  kind: 'seal' | 'logo' | 'bottle';
  tone?: 'color' | 'mono';
  /** The mono file's colour. */
  color?: string;
  width?: number;
  height?: number;
  /** Announced as an image with this name; without it the mark is hidden from screen readers. */
  label?: string;
};

export function BrandMark({ kind, tone = 'color', color, width, height, label }: Props) {
  const file =
    kind === 'bottle' ? BRAND_SVGS['adli-bottle-icon-mono'] : BRAND_SVGS[`adli-${kind}${tone === 'mono' ? '-mono' : ''}`];
  const w = width ?? (height ?? 0) * file.aspect;
  const h = height ?? (width ?? 0) / file.aspect;
  return (
    <View
      style={{ width: w, height: h }}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <SvgXml xml={file.xml} width={w} height={h} color={color} />
    </View>
  );
}
