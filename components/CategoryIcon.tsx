import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/*
  The categories' line icons, the website's CategoryIcon (src/components/icons.tsx CATEGORY_PATHS), the same paths in
  react-native-svg: 1.5 stroke, round ends. categories.icon holds the name; an unknown or missing one draws the perfume.
*/

const thin = { strokeWidth: 1 };

const PATHS: Record<string, ReactNode> = {
  perfume: (
    <>
      <Path d="M10 3h4v3h-4z" />
      <Rect x="6" y="6" width="12" height="15" rx="2" />
      <Path d="M9 11h6" {...thin} />
    </>
  ),
  shaver: (
    <>
      <Rect x="8" y="9" width="8" height="12" rx="3" />
      <Path d="M7 3h10v3a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z" />
      <Path d="M9 5h6M12 13v3" {...thin} />
    </>
  ),
  cap: (
    <>
      <Path d="M4 15a8 8 0 0 1 16 0z" />
      <Path d="M20 15c1.2 0 2 .6 2 1.4 0 .6-.6 1.1-1.6 1.1H11" />
      <Path d="M12 7V5.5" />
    </>
  ),
  watch: (
    <>
      <Circle cx="12" cy="12" r="5.5" />
      <Path d="M9 7l.7-4h4.6L15 7M9 17l.7 4h4.6L15 17M12 9.5V12l1.6 1.2" />
    </>
  ),
  underwear: (
    <>
      <Path d="M3.5 6h17v3.5c-3 0-5.6 2.4-6.4 7.5H9.9C9.1 11.9 6.5 9.5 3.5 9.5z" />
      <Path d="M3.5 8h17" {...thin} />
    </>
  ),
  sports: <Path d="M3 12h2M19 12h2M5 8.5v7M19 8.5v7M7.5 7v10M16.5 7v10M7.5 12h9" />,
  sunglasses: (
    <>
      <Path d="M2.5 9h19" />
      <Path d="M3.5 9l.6 4.2a2.5 2.5 0 0 0 2.5 2.1h1.6a2.5 2.5 0 0 0 2.4-1.9L11 9M13 9l.4 4.4a2.5 2.5 0 0 0 2.4 1.9h1.6a2.5 2.5 0 0 0 2.5-2.1L20.5 9" />
    </>
  ),
  gift: (
    <>
      <Rect x="4" y="9" width="16" height="12" rx="1" />
      <Path d="M3 9h18M12 9v12M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9c2 0 5.5 0 5.5-1.5S13.5 5.5 12 9" />
    </>
  ),
  beard: (
    <>
      <Path d="M5 5v5a7 7 0 0 0 14 0V5" />
      <Path d="M9 12.5c1.8-1 4.2-1 6 0M10 16.5h4" />
    </>
  ),
  body: (
    <>
      <Path d="M9 3h6v3.5H9z" />
      <Path d="M8 6.5h8l1 3.5v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10z" />
      <Path d="M10 14h4" {...thin} />
    </>
  ),
  /** «كل المنتجات»: four squares (not a category's icon on the website, which shows a text pill there). */
  all: (
    <>
      <Rect x="4" y="4" width="7" height="7" rx="1.5" />
      <Rect x="13" y="4" width="7" height="7" rx="1.5" />
      <Rect x="4" y="13" width="7" height="7" rx="1.5" />
      <Rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
};

export function CategoryIcon({ name, size = 24, color }: { name: string | null; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      {(name && PATHS[name]) || PATHS.perfume}
    </Svg>
  );
}
