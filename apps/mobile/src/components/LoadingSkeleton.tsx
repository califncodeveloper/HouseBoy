import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';

export interface LoadingSkeletonProps {
  width?: number | `${number}%` | 'auto';
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
  variant?: 'rect' | 'circle' | 'text';
  testID?: string;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  width = '100%',
  height = 20,
  borderRadius = 8,
  style,
  variant = 'rect',
  testID = 'loading-skeleton',
}) => {
  const [opacity] = useState(() => new Animated.Value(0.3));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    return () => {
      pulse.stop();
    };
  }, [opacity]);

  const computedBorderRadius = variant === 'circle' ? (typeof height === 'number' ? height / 2 : 20) : borderRadius;

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.skeleton,
        {
          width: width as any,
          height,
          borderRadius: computedBorderRadius,
          opacity,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.charcoal[200],
  },
});
