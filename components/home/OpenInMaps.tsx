import { useState } from 'react';
import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { MAPS_APPS, mapsUrl } from '../../lib/maps';
import { SALON } from '../../lib/salon';
import { colors } from '../../lib/theme';
import { ListGroup, ListRow } from '../ui/List';
import { Sheet } from '../ui/Sheet';

/*
  «افتح في»: the salon's pin in Apple Maps, Google Maps or Waze. On an iPhone the system's action sheet with «إلغاء»;
  elsewhere (Android, the web build) the app's own sheet with the same three choices. Each opens its app's universal
  link (lib/maps.ts), so it falls back to the browser when the app isn't there.
*/
export function useOpenInMaps() {
  const [sheet, setSheet] = useState(false);
  const geo = SALON.geo;
  const go = (i: number) => {
    if (geo) Linking.openURL(mapsUrl(MAPS_APPS[i].app, geo, SALON.name)).catch(() => undefined);
  };

  const open = () => {
    if (!geo) return;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'افتح في', options: [...MAPS_APPS.map((m) => m.label), 'إلغاء'], cancelButtonIndex: MAPS_APPS.length, tintColor: colors.accentInk },
        (i) => {
          if (i < MAPS_APPS.length) go(i);
        },
      );
    } else setSheet(true);
  };

  const element = (
    <Sheet visible={sheet} onClose={() => setSheet(false)} title="افتح في">
      <ListGroup>
        {MAPS_APPS.map((m, i) => (
          <ListRow
            key={m.app}
            title={m.label}
            onPress={() => {
              setSheet(false);
              go(i);
            }}
          />
        ))}
      </ListGroup>
    </Sheet>
  );

  return { open: geo ? open : undefined, element };
}
