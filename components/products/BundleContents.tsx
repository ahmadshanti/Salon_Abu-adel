import { router } from 'expo-router';
import { formatPrice } from '../../lib/format';
import type { BundleLine } from '../../lib/queries';
import { ListGroup, ListRow } from '../ui/List';

/**
 * What a gift bundle holds, the website's BundleContents as a grouped list: each piece with its own price (a tap opens
 * it), then what they cost apart, and the saving under the group («توفّر ₪ 40»).
 */
export function BundleContents({ lines, bundlePrice }: { lines: BundleLine[]; bundlePrice: number }) {
  if (lines.length === 0) return null;
  const separate = lines.reduce((sum, l) => sum + l.qty * l.unit_price_ils, 0);
  const saving = separate - bundlePrice;
  return (
    <ListGroup title="في البكجة" footer={saving > 0 ? `قيمتها منفصلة ${formatPrice(separate)}، توفّر ${formatPrice(saving)}` : undefined}>
      {lines.map((l, i) => {
        const name = `${l.qty > 1 ? `${l.qty} × ` : ''}${l.label_ar ? `${l.name_ar} ${l.label_ar}` : l.name_ar}`;
        const slug = l.slug;
        return (
          <ListRow
            key={i}
            title={name}
            value={formatPrice(l.qty * l.unit_price_ils)}
            onPress={slug ? () => router.push({ pathname: '/product/[slug]', params: { slug } }) : undefined}
          />
        );
      })}
    </ListGroup>
  );
}
