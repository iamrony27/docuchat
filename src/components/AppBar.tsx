import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconButton, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { BrandMark } from './BrandMark';

interface AppBarProps {
  title?: string;
  showBrand?: boolean;
  right?: React.ReactNode;
}

export function AppBar({ title, showBrand, right }: AppBarProps) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={styles.bar}>
      <IconButton icon="arrow-left" size={22} onPress={() => router.back()} accessibilityLabel="Back" />
      {showBrand ? <BrandMark size={34} /> : null}
      <Text style={[styles.title, { color: theme.colors.onSurface }]} numberOfLines={1}>{title ?? ''}</Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 4, paddingRight: 8 },
  title: { flex: 1, fontSize: 19, fontWeight: '800', marginLeft: 4 },
  right: { minWidth: 40, alignItems: 'flex-end' },
});
