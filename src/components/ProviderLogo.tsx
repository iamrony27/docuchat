import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { providerBrand } from '@/config/providerBrand';
import type { ProviderProtocol } from '@/core/types';

interface ProviderLogoProps {
  protocol: ProviderProtocol | string;
  size?: number;
}

/** Brand-colored badge with the provider's official monochrome mark. */
export function ProviderLogo({ protocol, size = 44 }: ProviderLogoProps) {
  const brand = providerBrand(protocol);
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: brand.color,
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
        },
      ]}
    >
      <Image
        source={brand.logo}
        resizeMode="contain"
        style={{ width: size * 0.58, height: size * 0.58 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
});
