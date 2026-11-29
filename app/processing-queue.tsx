import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { ProgressBar, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { listJobs } from '@/db/jobs';
import { getDocument } from '@/db/documents';
import type { JobRecord } from '@/core/types';

export default function ProcessingQueue() {
  const theme = useTheme();
  const [jobs, setJobs] = useState<(JobRecord & { name: string })[]>([]);
  const load = useCallback(() => {
    listJobs().then(async (rows) => {
      const enriched = await Promise.all(rows.map(async (row) => ({
        ...row,
        name: (await getDocument(row.documentId))?.name ?? row.documentId,
      })));
      setJobs(enriched);
    });
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // Live progress: keep the queue in sync while a job is running.
  useEffect(() => {
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar title="Processing queue" />
      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}>
            <MaterialCommunityIcons
              name={item.stage === 'failed' ? 'alert-circle-outline' : item.stage === 'indexed' ? 'check-circle-outline' : 'sync' }
              size={22}
              color={item.stage === 'failed' ? BRAND.danger : item.stage === 'indexed' ? BRAND.success : BRAND.coral}
            />
            <View style={styles.info}>
              <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>{item.name}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>{item.stage}</Text>
              <ProgressBar progress={item.progress} color={BRAND.coral} style={styles.progress} />
              {item.error ? <Text style={{ color: BRAND.danger, fontSize: 11 }} numberOfLines={2}>{item.error}</Text> : null}
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 40 }}>No processing activity yet.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12 },
  list: { paddingTop: 12 },
  row: { flexDirection: 'row', gap: 12, borderRadius: 18, padding: 14, marginBottom: 8 },
  info: { flex: 1 },
  name: { fontWeight: '700', fontSize: 14 },
  progress: { height: 5, borderRadius: 3, marginTop: 8 },
});
