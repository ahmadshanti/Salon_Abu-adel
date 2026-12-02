import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

/*
  The salon on a map (the website's MapOnTap, for a phone): the system's map (Apple Maps on an iPhone), still: no
  scrolling, zooming or tapping inside it; the card around it opens the full map. The web build has its own file
  (SalonMap.web.tsx): react-native-maps has no web view.
*/
export function SalonMap({ lat, lng, title }: { lat: number; lng: number; title: string }) {
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: 0.004, longitudeDelta: 0.004 }}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      showsPointsOfInterests={false}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Marker coordinate={{ latitude: lat, longitude: lng }} title={title} />
    </MapView>
  );
}
