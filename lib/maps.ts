/*
  The salon's pin in each maps app, through its universal link: the app opens when it is installed, the browser
  otherwise (the owner's choice, 2026-12-02). Apple Maps: maps.apple.com with the pin and its name; Google Maps: the
  search API with the coordinates (the same as SALON.mapUrl); Waze: waze.com/ul, straight to directions.
*/

export type MapsApp = 'apple' | 'google' | 'waze';

export const MAPS_APPS: { app: MapsApp; label: string }[] = [
  { app: 'apple', label: 'خرائط Apple' },
  { app: 'google', label: 'خرائط Google' },
  { app: 'waze', label: 'Waze' },
];

export function mapsUrl(app: MapsApp, at: { lat: number; lng: number }, name: string): string {
  const ll = `${at.lat},${at.lng}`;
  switch (app) {
    case 'apple':
      return `https://maps.apple.com/?ll=${ll}&q=${encodeURIComponent(name)}`;
    case 'google':
      return `https://www.google.com/maps/search/?api=1&query=${ll}`;
    case 'waze':
      return `https://waze.com/ul?ll=${ll}&navigate=yes`;
  }
}
