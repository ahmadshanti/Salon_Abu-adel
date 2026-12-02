import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet } from 'react-native';
import { cartStore, type CartLine } from '../../lib/cart-store';
import { colors, radius, space, TOUCH } from '../../lib/theme';
import { Button } from '../Button';
import { CartPlusIcon, CheckIcon } from '../icons';

/*
  The website's AddToOrderButton: «أضف للطلب» → «أُضيف للطلب» for 1.5 s. The same action name through the whole flow
  (brand book: «أضف للطلب» → «أُضيف للطلب» → «أرسل الطلب على واتساب»). variant "icon": the card's small dark square
  (a cart with +), the same words for screen readers, a check while added. Out of stock: disabled «نفدت الكمية».
  The website's fly-to-cart arc has no header bottle to fly to in the app, so it is left out.
*/
export function AddToOrderButton({
  product,
  outOfStock,
  variant = 'text',
}: {
  product: Omit<CartLine, 'qty'>;
  outOfStock?: boolean;
  variant?: 'text' | 'icon';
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

  if (variant === 'icon') {
    return (
      <Pressable
        onPress={add}
        disabled={outOfStock}
        hitSlop={(TOUCH - 40) / 2}
        accessibilityRole="button"
        accessibilityLabel={outOfStock ? 'نفدت الكمية' : added ? 'أُضيف للطلب' : 'أضف للطلب'}
        accessibilityState={{ disabled: !!outOfStock }}
        style={({ pressed }) => [
          styles.square,
          (added || pressed) && styles.squareOn,
          pressed && styles.squarePressed,
          outOfStock && styles.squareDisabled,
        ]}
      >
        {added ? <CheckIcon size={20} color={colors.onAccent} /> : <CartPlusIcon size={20} color={colors.ground} />}
      </Pressable>
    );
  }

  if (outOfStock) {
    return (
      <Button variant="primary" disabled onPress={() => {}}>
        نفدت الكمية
      </Button>
    );
  }
  return (
    <Button variant="primary" onPress={add}>
      {added ? 'أُضيف للطلب' : 'أضف للطلب'}
    </Button>
  );
}

/** The card's square (components.css .ad-cart-btn): 40px, --ink with a --ground icon, a 44px touch area. */
export const cartSquare = StyleSheet.create({
  square: {
    width: 40,
    height: 40,
    borderRadius: radius.md - space[1],
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const styles = StyleSheet.create({
  square: cartSquare.square,
  squareOn: { backgroundColor: colors.accent },
  squarePressed: { transform: [{ scale: 0.94 }] },
  squareDisabled: { opacity: 0.35, backgroundColor: colors.ink },
});
