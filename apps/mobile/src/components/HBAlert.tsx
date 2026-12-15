import React from 'react';
import { View, Text, StyleSheet, type ViewStyle } from 'react-native';
import { Glyph } from './Glyph';

export type AlertType = 'error' | 'warning' | 'info' | 'success';

export interface HBAlertProps {
  type?: AlertType;
  title?: string;
  message: string;
  style?: ViewStyle;
  testID?: string;
}

export const HBAlert: React.FC<HBAlertProps> = ({
  type = 'info',
  title,
  message,
  style,
  testID = 'hb-alert',
}) => {
  const getTheme = () => {
    switch (type) {
      case 'error':
        return {
          bg: '#FEF2F2',
          border: '#FCA5A5',
          text: '#991B1B',
          icon: '⚠️',
        };
      case 'warning':
        return {
          bg: '#FFFBEB',
          border: '#FCD34D',
          text: '#92400E',
          icon: '🔔',
        };
      case 'success':
        return {
          bg: '#ECFDF5',
          border: '#6EE7B7',
          text: '#065F46',
          icon: '✅',
        };
      case 'info':
      default:
        return {
          bg: '#EEF3FD',
          border: '#AFC7F6',
          text: '#1746A2',
          icon: 'ℹ️',
        };
    }
  };

  const theme = getTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bg, borderColor: theme.border },
        style,
      ]}
      testID={testID}
      accessibilityRole="alert"
    >
      <Glyph style={styles.icon}>{theme.icon}</Glyph>
      <View style={styles.textContainer}>
        {title ? (
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        ) : null}
        <Text style={[styles.message, { color: theme.text }]}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 16,
  },
  icon: {
    fontSize: 16,
    marginRight: 10,
    marginTop: 1,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
});

export default HBAlert;
