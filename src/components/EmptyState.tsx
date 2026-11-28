import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { BrandMark } from './BrandMark';

interface EmptyStateProps {
  title: string;
  body: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <View style={[styles.orb, { backgroundColor: theme.dark ? '#1B3668' : BRAND_LAVENDER }]}>
        <BrandMark size={76} />
      </View>
      <Text style={[styles.title, { color: theme.colors.onSurface }]}>{title}</Text>
      <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>{body}</Text>
      {action}
    </View>
  );
}

const BRAND_LAVENDER = '#E7E7FF';
const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 46, paddingHorizontal: 12 },
  orb: { width: 148, height: 148, borderRadius: 74, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 320 },
});
