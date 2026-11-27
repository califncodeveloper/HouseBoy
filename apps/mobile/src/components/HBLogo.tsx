import React from 'react';
import { View, Image, StyleSheet, type ViewStyle, type ImageStyle } from 'react-native';

export type LogoVariant = 'full' | 'horizontal' | 'icon' | 'stacked';
export type LogoSize = 'sm' | 'md' | 'lg' | 'xl';

export interface HBLogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  style?: ViewStyle;
  imageStyle?: ImageStyle;
  testID?: string;
}

const logoSources = {
  full: require('../../assets/images/house-boy-full.png'),
  horizontal: require('../../assets/images/house-boy-horizontal.png'),
  icon: require('../../assets/images/house-boy-icon.png'),
  stacked: require('../../assets/images/house-boy-stacked.png'),
};

const dimensions: Record<LogoVariant, Record<LogoSize, { width: number; height: number }>> = {
  full: {
    sm: { width: 140, height: 70 },
    md: { width: 200, height: 100 },
    lg: { width: 260, height: 130 },
    xl: { width: 320, height: 160 },
  },
  horizontal: {
    sm: { width: 130, height: 36 },
    md: { width: 180, height: 50 },
    lg: { width: 230, height: 64 },
    xl: { width: 280, height: 78 },
  },
  icon: {
    sm: { width: 44, height: 44 },
    md: { width: 64, height: 64 },
    lg: { width: 96, height: 96 },
    xl: { width: 128, height: 128 },
  },
  stacked: {
    sm: { width: 120, height: 100 },
    md: { width: 160, height: 134 },
    lg: { width: 220, height: 184 },
    xl: { width: 280, height: 234 },
  },
};

export const HBLogo: React.FC<HBLogoProps> = ({
  variant = 'full',
  size = 'md',
  style,
  imageStyle,
  testID = 'hb-logo',
}) => {
  const currentDimensions = dimensions[variant][size];
  const source = logoSources[variant];

  return (
    <View style={[styles.container, style]} testID={testID}>
      <Image
        source={source}
        style={[
          {
            width: currentDimensions.width,
            height: currentDimensions.height,
          },
          imageStyle,
        ]}
        resizeMode="contain"
        accessibilityLabel="House Boy — Your Home, Our Care."
        accessibilityRole="image"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default HBLogo;
