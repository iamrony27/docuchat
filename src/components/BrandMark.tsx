import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LOGO_TRANSPARENT, SPLASH_ICON } from '@/config/brand';

interface BrandMarkProps {
  size?: number;
  wordmark?: boolean;
}

export function BrandMark({ size = 92, wordmark = false }: BrandMarkProps) {
  if (wordmark) {
    return <Image source={LOGO_TRANSPARENT} style={{ width: size * 2.6, height: size }} resizeMode="contain" />;
  }
  return <Image source={SPLASH_ICON} style={{ width: size, height: size }} resizeMode="contain" />;
}

export function BrandHeader({ size = 40 }: { size?: number }) {
  return (
    <View style={styles.header}>
      <Image source={SPLASH_ICON} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({ header: { alignItems: 'center', justifyContent: 'center' } });
