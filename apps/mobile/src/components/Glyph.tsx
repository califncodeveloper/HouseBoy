import React from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Vector replacement for emoji glyphs. Existing code keeps passing the emoji it used before;
 * this maps it to a consistent line icon so the UI never depends on the device's emoji font.
 */
const ICONS: Record<string, { name: IconName; color?: string }> = {
  '🏠': { name: 'home-outline' },
  '🏢': { name: 'business-outline' },
  '📍': { name: 'location-outline' },
  '📅': { name: 'calendar-outline' },
  '🗓': { name: 'calendar-outline' },
  '🕒': { name: 'time-outline' },
  '⏱': { name: 'timer-outline' },
  '💬': { name: 'chatbubble-ellipses-outline' },
  '👤': { name: 'person-outline' },
  '👷': { name: 'construct-outline' },
  '🔔': { name: 'notifications-outline' },
  '🔍': { name: 'search-outline' },
  '📋': { name: 'clipboard-outline' },
  '🛠': { name: 'build-outline' },
  '⚡': { name: 'flash-outline' },
  '✅': { name: 'checkmark-circle-outline' },
  '⚠': { name: 'warning-outline' },
  'ℹ': { name: 'information-circle-outline' },
  '🛡': { name: 'shield-checkmark-outline' },
  '📝': { name: 'create-outline' },
  '🏗': { name: 'construct-outline' },
  '🔄': { name: 'refresh-outline' },
  '⚙': { name: 'settings-outline' },
  '🔒': { name: 'lock-closed-outline' },
  '☕': { name: 'cafe-outline' },
  '🟢': { name: 'ellipse', color: colors.status.success },
  '🔵': { name: 'ellipse', color: colors.primary.DEFAULT },
  '⚪': { name: 'ellipse', color: '#CBD5E1' },
  '🚫': { name: 'ban-outline' },
  '⏳': { name: 'hourglass-outline' },
  '⏸': { name: 'pause-circle-outline' },
  '📞': { name: 'call-outline' },
  '🗺': { name: 'map-outline' },
  '📊': { name: 'stats-chart-outline' },
  '✨': { name: 'sparkles-outline' },
  '🙈': { name: 'eye-off-outline' },
  '👁': { name: 'eye-outline' },
};

interface GlyphProps {
  children?: string | null;
  style?: StyleProp<TextStyle>;
  size?: number;
  color?: string;
}

export const Glyph: React.FC<GlyphProps> = ({ children, style, size, color }) => {
  const key = String(children ?? '').replace(/️/g, '').trim();
  const icon = ICONS[key];
  if (!icon) return null;
  const flat = StyleSheet.flatten(style) ?? {};
  return (
    <Ionicons
      name={icon.name}
      size={size ?? (typeof flat.fontSize === 'number' ? flat.fontSize : 20)}
      color={color ?? (typeof flat.color === 'string' ? flat.color : icon.color ?? colors.text.secondary)}
      style={style}
      accessible={false}
    />
  );
};
