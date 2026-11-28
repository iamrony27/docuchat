import React from 'react';
import { StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

/** Decorative brain mark used as a faint watermark on the knowledge-base card.
 * It is rendered with the bundled MaterialCommunityIcons vector font, so it
 * works in Expo Go and in the existing APK without a native rebuild. The SVG
 * source is kept at assets/images/brain.svg for reference and future native use. */
export function BrainGlyph({ size = 130, color = '#0B2047', opacity = 0.07 }: {
  size?: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <View style={[styles.wrap, { opacity }]} pointerEvents="none">
      <MaterialCommunityIcons name="brain" size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', justifyContent: 'center' } });
