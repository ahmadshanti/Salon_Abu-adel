import { useState } from 'react';
import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { MAPS_APPS, mapsUrl } from '../../lib/maps';
import { SALON } from '../../lib/salon';
import { colors } from '../../lib/theme';
import { ListGroup, ListRow } from '../ui/List';
import { Sheet } from '../ui/Sheet';

/*
  «افتح في»: the salon's pin in Apple Maps, Google Maps or Waze. On an iPhone the system's action sheet with «إلغاء»;
  elsewhere (Android, the web build) the app's own sheet. Android has no Apple Maps, so there the sheet offers Google
  Maps and Waze only. Each opens its app's universal link (lib/maps.ts), so it falls back to the browser when the app
  isn't there.
*/
const APPS = Platform.OS === 'android' ? MAPS_APPS.filter((m) => m.app !== 'apple') : MAPS_APPS;
export function useOpenInMaps() {
  const [sheet, setSheet] = useState(false);
  const geo = SALON.geo;
  const go = (i: number) => {
    if (geo) Linking.openURL(mapsUrl(APPS[i].app, geo, SALON.name)).catch(() => undefined);
  };

  const open = () => {
    if (!geo) return;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'افتح في', options: [...APPS.map((m) => m.label), 'إلغاء'], cancelButtonIndex: APPS.length, tintColor: colors.accentInk },
        (i) => {
          if (i < APPS.length) go(i);
        },
      );
    } else setSheet(true);
  };

  const element = (
    <Sheet visible={sheet} onClose={() => setSheet(false)} title="افتح في">
      <ListGroup>
        {APPS.map((m, i) => (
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
