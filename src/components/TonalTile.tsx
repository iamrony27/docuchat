import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BRAND } from '@/config/brand';

/** Deeper versions of the tonal colors used for the home tiles. */
const DEEP_TONALS: Record<string, string> = {
  [BRAND.blush]: '#F7AFA0',
  [BRAND.sky]: '#A8C6F5',
  [BRAND.lavender]: '#BFB6F2',
  [BRAND.mint]: '#9BDAC0',
  [BRAND.butter]: '#F3D07A',
};

interface TonalTileProps {
  icon: React.ReactNode;
  label: string;
  detail?: string;
  color: string;
  onPress: () => void;
}

export function TonalTile({ icon, label, detail, color, onPress }: TonalTileProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => { scale.value = withSpring(0.96); }}
      onPressOut={() => { scale.value = withSpring(1); }}
      android_ripple={{ color: 'rgba(0,0,0,0.04)' }}
      style={styles.wrapper}
    >
      <Animated.View
        style={[
          styles.tile,
          { backgroundColor: DEEP_TONALS[color] ?? color },
          animatedStyle,
        ]}
      >
        <View style={styles.icon}>{icon}</View>
        <Text style={[styles.label, { color: '#000000' }]} numberOfLines={2}>{label}</Text>
        {detail ? <Text style={[styles.detail, { color: '#000000' }]}>{detail}</Text> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '47%', borderRadius: 24, overflow: 'hidden' },
  tile: { minHeight: 132, borderRadius: 24, padding: 16, justifyContent: 'space-between' },
  icon: { marginBottom: 4 },
  label: { fontSize: 17, fontWeight: '700', lineHeight: 21 },
  detail: { fontSize: 16, marginTop: 0 },
});
