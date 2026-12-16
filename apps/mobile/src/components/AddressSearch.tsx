import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { HBTextInput } from './HBTextInput';
import { geoapifyEnabled, searchPlaces, type PlaceSuggestion } from '../services/geoapify';

interface Props {
  onSelect: (place: PlaceSuggestion) => void;
}

/** Type-ahead address lookup that fills the form below it. Hidden when no Geoapify key is configured. */
export const AddressSearch: React.FC<Props> = ({ onSelect }) => {
  const [text, setText] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);

  useEffect(() => {
    if (text.trim().length < 3) {
      setResults([]);
      return;
    }
    let stale = false;
    const t = setTimeout(() => {
      searchPlaces(text.trim())
        .then((r) => !stale && setResults(r))
        .catch(() => !stale && setResults([]));
    }, 400);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [text]);

  if (!geoapifyEnabled) return null;

  return (
    <View style={styles.wrap} testID="address-search">
      <HBTextInput
        label="Search your address"
        value={text}
        onChangeText={setText}
        placeholder="Start typing street, area or landmark"
        helperText="Pick a result to fill the fields below, then check them."
      />
      {results.map((r) => (
        <TouchableOpacity
          key={`${r.lat},${r.lon},${r.label}`}
          style={styles.row}
          onPress={() => {
            onSelect(r);
            setText('');
            setResults([]);
          }}
        >
          <Text style={styles.rowText} numberOfLines={2}>
            {r.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 8 },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: { fontSize: 14, color: colors.text.primary },
});
