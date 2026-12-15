import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { Glyph } from './Glyph';

export interface ServiceSearchBarProps {
  value?: string;
  onChangeText?: (text: string) => void;
  onSearch?: (query: string) => void;
  onClear?: () => void;
  placeholder?: string;
  style?: ViewStyle;
  testID?: string;
}

export const ServiceSearchBar: React.FC<ServiceSearchBarProps> = ({
  value: controlledValue,
  onChangeText,
  onSearch,
  onClear,
  placeholder = 'What service do you need?',
  style,
  testID = 'service-search-bar',
}) => {
  const [internalValue, setInternalValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const query = controlledValue !== undefined ? controlledValue : internalValue;

  const handleChangeText = (text: string) => {
    if (controlledValue === undefined) {
      setInternalValue(text);
    }
    onChangeText?.(text);
  };

  const handleClear = () => {
    if (controlledValue === undefined) {
      setInternalValue('');
    }
    onChangeText?.('');
    onClear?.();
  };

  const handleSubmit = () => {
    onSearch?.(query);
  };

  return (
    <View
      style={[
        styles.container,
        isFocused && styles.containerFocused,
        style,
      ]}
      testID={testID}
    >
      <Glyph style={styles.searchIcon}>🔍</Glyph>
      <TextInput
        value={query}
        onChangeText={handleChangeText}
        onSubmitEditing={handleSubmit}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.text.muted}
        style={styles.input}
        returnKeyType="search"
        accessibilityLabel="Search services input"
        accessibilityRole="search"
        testID={`${testID}-input`}
      />
      {query.length > 0 ? (
        <TouchableOpacity
          onPress={handleClear}
          activeOpacity={0.6}
          style={styles.clearButton}
          testID={`${testID}-clear`}
          accessibilityLabel="Clear search input"
          accessibilityRole="button"
        >
          <Text style={styles.clearIcon}>✕</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  containerFocused: {
    borderColor: colors.primary.DEFAULT,
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
    paddingVertical: 0,
    height: '100%',
  },
  clearButton: {
    padding: 6,
    marginLeft: 6,
  },
  clearIcon: {
    fontSize: 14,
    color: colors.text.muted,
  },
});
