import { Plus } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { cartStore, type CartLine } from '../../lib/cart-store';
import { colors, layout, radius, TOUCH } from '../../lib/theme';
import { CheckIcon } from '../icons';
import { Button } from '../ui/Button';
import { PressableScale } from '../ui/PressableScale';

/*
  «أضف للطلب» → «أُضيف للطلب» for 1.5 s, the website's AddToOrderButton and the same names through the whole flow
  (brand book: «أضف للطلب» → «أُضيف للطلب» → «أرسل الطلب على واتساب»). Adding plays the success haptic; the cart's
  badge in the bar pops (CartButton). variant "round": the card's round green button (a plus, a check while added),
  the same words for screen readers. Out of stock: disabled «نفدت الكمية». What it adds is unchanged (cartStore.add).
*/
export function AddToOrderButton({
  product,
  outOfStock,
  variant = 'text',
}: {
  product: Omit<CartLine, 'qty'>;
  outOfStock?: boolean;
  variant?: 'text' | 'round';
}) {
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function add() {
    cartStore.add(product);
    setAdded(true);
    AccessibilityInfo.announceForAccessibility(`أُضيف ${product.name_ar} للطلب`);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1500);
  }

  if (variant === 'round') {
    return (
      <PressableScale
        onPress={add}
        disabled={outOfStock}
        haptic="success"
        scaleTo={0.9}
        hitSlop={(TOUCH - ROUND) / 2}
        accessibilityRole="button"
        accessibilityLabel={outOfStock ? 'نفدت الكمية' : added ? 'أُضيف للطلب' : 'أضف للطلب'}
        accessibilityState={{ disabled: !!outOfStock }}
        style={[roundButton.disc, outOfStock && roundButton.off]}
      >
        {added ? <CheckIcon size={20} color={colors.onAccent} /> : <Plus size={20} color={colors.onAccent} strokeWidth={2.5} />}
      </PressableScale>
    );
  }

  if (outOfStock) return <Button title="نفدت الكمية" disabled onPress={() => undefined} style={styles.grow} />;
  return <Button title={added ? 'أُضيف للطلب' : 'أضف للطلب'} haptic="success" onPress={add} style={styles.grow} />;
}

/** The round button's size: a 36pt disc with a 44pt touch area. */
const ROUND = layout.compact;

/** The card's round green button, also for a product with options (it opens the page) and for one out of stock. */
export const roundButton = StyleSheet.create({
  disc: {
    width: ROUND,
    height: ROUND,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
});

/** A round button that isn't one (out of stock, no variant to add): the same disc, dimmed, for the layout. */
export function RoundPlaceholder() {
  return <View style={[roundButton.disc, roundButton.off]} />;
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
});
