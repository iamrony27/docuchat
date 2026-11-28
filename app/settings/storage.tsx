import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Paths } from 'expo-file-system';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { clearCache, storageUsage } from '@/core/storage/files';
import { useApp } from '@/state/AppContext';

export default function StorageSettings() {
  const theme = useTheme();
  const { t } = useApp();
  const [usage, setUsage] = useState({ documentsBytes: 0, documentCount: 0 });
  const [cleared, setCleared] = useState(false);
  useEffect(() => { storageUsage().then(setUsage); }, []);
  return (
    <Screen>
      <AppBar title={t('storage')} />
      <View style={[styles.hero, { backgroundColor: BRAND.butter }]}>
        <MaterialCommunityIcons name="database-outline" size={44} color="#B98200" />
        <Text style={[styles.value, { color: BRAND.navy }]}>{formatBytes(usage.documentsBytes)}</Text>
        <Text style={{ color: theme.colors.onSurfaceVariant }}>{usage.documentCount} original files stored locally</Text>
      </View>
      <View style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Text style={{ color: theme.colors.onSurface }}>Free device space</Text>
        <Text style={{ color: theme.colors.onSurface, fontWeight: '700' }}>{formatBytes(Paths.availableDiskSpace)}</Text>
      </View>
      <Button icon="broom" onPress={async () => { await clearCache(); setCleared(true); }}>
        Clear temporary scan cache
      </Button>
      {cleared ? <Text style={{ color: BRAND.success, marginTop: 8 }}>Cache cleared.</Text> : null}
      <Text style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        Deleting documents from the library also removes their database records, FTS entries and embeddings. Android Storage Access Framework files are copied into app-private storage, so originals are preserved.
      </Text>
    </Screen>
  );
}

function formatBytes(value: number) {
  if (value < 1048576) return `${(value / 1024).toFixed(0)} KB`;
  if (value < 1073741824) return `${(value / 1048576).toFixed(1)} MB`;
  return `${(value / 1073741824).toFixed(2)} GB`;
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 24, alignItems: 'center', marginTop: 12 },
  value: { fontSize: 26, fontWeight: '800', marginTop: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', borderRadius: 18, padding: 14, marginTop: 18 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 18 },
});
