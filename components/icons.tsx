import Svg, { Circle, Path } from 'react-native-svg';

/** The website's cart-and-plus icon (src/components/icons.tsx CartPlusIcon), the same paths. */
export function CartPlusIcon({ size = 22, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2.5 3.5h2.2l2.4 11.1a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1l1.6-6.2H6.1" />
      <Circle cx="9.5" cy="19.8" r="1.2" />
      <Circle cx="17" cy="19.8" r="1.2" />
      <Path d="M13 6.2v5M10.5 8.7h5" />
    </Svg>
  );
}
