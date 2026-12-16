import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { HBButton } from './HBButton';
import { getCoverage, isServiceable, FALLBACK_NOT_SERVICEABLE } from '../services/coverage';
import { mapPickerHtml, reverseGeocode, type PlaceSuggestion } from '../services/geoapify';

// shortcut: default centre is Chennai, where the service runs today; add per-city defaults when it expands.
const DEFAULT_CENTER = { lat: 13.0827, lon: 80.2707 };

export interface PickedLocation extends Partial<PlaceSuggestion> {
  lat: number;
  lon: number;
}

interface Props {
  initial?: { lat: number; lon: number } | null;
  onConfirm: (place: PickedLocation) => void;
  onClose: () => void;
}

/** Full-screen map. The customer pans the map under the pin, or jumps to their current location. */
export const MapPicker: React.FC<Props> = ({ initial, onConfirm, onClose }) => {
  const start = initial ?? DEFAULT_CENTER;
  const html = useRef(mapPickerHtml(start.lat, start.lon)).current;
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const center = useRef(start);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const useMyLocation = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setMessage('Location permission is off. Allow it in Settings, or move the map to your address.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      web.current?.injectJavaScript(`window.goTo(${pos.coords.latitude},${pos.coords.longitude});true;`);
    } catch {
      setMessage('Could not get your location. Turn on GPS, or move the map to your address.');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    const { lat, lon } = center.current;
    const place = await reverseGeocode(lat, lon).catch(() => null);
    const coverage = await getCoverage();
    setBusy(false);
    // Unknown pincode (no reverse-geocode result) is let through; the form's PIN check and the server still apply.
    if (place?.postalCode && !isServiceable(coverage, place.postalCode)) {
      setMessage(coverage?.notServiceableMessage ?? FALLBACK_NOT_SERVICEABLE);
      return;
    }
    onConfirm(place ?? { lat, lon });
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} testID="map-picker">
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Set location on map</Text>
          <View style={{ width: 52 }} />
        </View>
        <WebView
          ref={web}
          style={styles.map}
          originWhitelist={['*']}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          onMessage={(e: WebViewMessageEvent): void => {
            try {
              const m = JSON.parse(e.nativeEvent.data) as { type?: string; lat?: number; lon?: number };
              if (m.type === 'move' && typeof m.lat === 'number' && typeof m.lon === 'number') {
                center.current = { lat: m.lat, lon: m.lon };
              }
            } catch {
              /* ignore */
            }
          }}
        />
        <View style={styles.footer}>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <HBButton title="Use my current location" variant="outline" size="md" onPress={useMyLocation} disabled={busy} testID="map-use-location" />
          <View style={{ height: 8 }} />
          <HBButton title="Confirm this location" variant="primary" size="lg" onPress={confirm} disabled={busy} testID="map-confirm" />
          {busy ? <ActivityIndicator style={{ marginTop: 8 }} color="#1747A0" /> : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  close: { fontSize: 15, color: '#1747A0', fontWeight: '600', width: 52 },
  title: { fontSize: 16, fontWeight: '700', color: '#182230' },
  map: { flex: 1 },
  footer: { padding: 16, backgroundColor: '#FFFFFF' },
  message: { color: '#B42318', fontSize: 13, marginBottom: 8 },
});
