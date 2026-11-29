import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { getStats } from '@/db/documents';
import { getSetting, setSetting } from '@/db/database';
import { listDocuments } from '@/db/documents';
import { reprocessDocument } from '@/core/jobs/pipeline';
import { useApp } from '@/state/AppContext';

export default function KnowledgeBaseScreen() {
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [stats, setStats] = useState({ total: 0, pages: 0, indexed: 0, pending: 0, failed: 0 });
  const [rebuilding, setRebuilding] = useState(false);
  const [lastIndexed, setLastIndexed] = useState('');
  const load = useCallback(() => {
    getStats().then(setStats);
    getSetting('lastIndexedAt', '').then((v) => setLastIndexed(v ? new Date(Number(v)).toLocaleString() : 'Never'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rebuild = async () => {
    setRebuilding(true);
    try {
      const docs = await listDocuments();
      const succeeded: string[] = [];
      const failed: { id: string; error: string }[] = [];
      for (const doc of docs) {
        try {
          // Reuses stored page text when present so user edits survive a rebuild.
          await reprocessDocument(doc.id, { allowCloudOcr: false });
          succeeded.push(doc.id);
        } catch (error) {
          failed.push({ id: doc.id, error: error instanceof Error ? error.message : String(error) });
        }
      }
      await setSetting('lastIndexedAt', String(Date.now()));
      refreshLibrary();
      load();
      if (failed.length) {
        Alert.alert(
          'Rebuild finished with errors',
          `${succeeded.length} document(s) indexed, ${failed.length} failed. Open Processing queue for details.`
        );
      }
    } catch (error) {
      Alert.alert('Rebuild failed', error instanceof Error ? error.message : String(error));
    } finally { setRebuilding(false); }
  };

  return (
    <Screen>
      <AppBar
        title={t('knowledgeBase')}
        right={
          <View style={styles.brainBadge}>
            <MaterialCommunityIcons name="brain" size={28} color={BRAND.coralDark} style={{ opacity: 1 }} />
          </View>
        }
      />
      <View style={[styles.hero, { backgroundColor: theme.dark ? BRAND.navySoft : BRAND.navy }]}>
        <MaterialCommunityIcons name="database-outline" size={44} color="#FFFFFF" />
        <Text style={styles.heroTitle}>
          {stats.indexed} of {stats.total} documents ready
        </Text>
        <Text style={styles.heroSub}>
          Last indexed: {lastIndexed}
        </Text>
      </View>
      <View style={styles.grid}>
        <Metric value={stats.total} label={t('totalDocuments')} tone="navy" theme={theme} />
        <Metric value={stats.pages} label={t('totalPages')} tone="blue" theme={theme} />
        <Metric value={stats.indexed} label={t('indexed')} tone="success" theme={theme} />
        <Metric value={stats.pending} label={t('pending')} tone="warning" theme={theme} />
        <Metric value={stats.failed} label={t('failedCount')} tone="danger" theme={theme} />
      </View>
      <Button mode="contained" icon="refresh" loading={rebuilding} onPress={rebuild} style={styles.button}>
        {t('rebuildKnowledgeBase')}
      </Button>
      <Button onPress={() => router.push('/processing-queue')}>{t('processingQueue')}</Button>
      <Button mode="contained" icon="file-search" onPress={() => router.push('/scan-pdfs')} style={[styles.button, styles.coralButton]} labelStyle={styles.buttonLabel}>
        Scan device PDFs
      </Button>
      <Text style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        Search uses SQLite FTS5 keyword matching plus local vector similarity. Embeddings are generated locally unless you opt into cloud embeddings.
      </Text>
    </Screen>
  );
}

type MetricTone = 'navy' | 'blue' | 'success' | 'warning' | 'danger';

const METRIC_COLORS: Record<MetricTone, { light: string; dark: string }> = {
  navy: { light: '#0B2047', dark: '#A9C4FF' },
  blue: { light: '#3B6BD6', dark: '#9DBAF6' },
  success: { light: '#0E8F60', dark: '#5FD3A8' },
  warning: { light: '#C98A00', dark: '#F5C451' },
  danger: { light: '#E04B3B', dark: '#FF8A7A' },
};

function Metric({ value, label, tone, theme }: { value: number; label: string; tone: MetricTone; theme: any }) {
  const color = theme.dark ? METRIC_COLORS[tone].dark : METRIC_COLORS[tone].light;
  return (
    <View style={[styles.metric, { backgroundColor: theme.colors.surfaceVariant }]}>
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brainBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFD4CB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { borderRadius: 26, padding: 22, alignItems: 'center', marginTop: 10 },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 10 },
  heroSub: { color: '#C9D5EE', fontSize: 12, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  metric: { width: '29%', minWidth: 100, borderRadius: 20, padding: 14 },
  value: { fontSize: 24, fontWeight: '800' },
  label: { fontSize: 11, marginTop: 2 },
  button: { borderRadius: 18, marginTop: 22 },
  coralButton: { backgroundColor: BRAND.coral },
  buttonLabel: { color: '#FFFFFF' },
  note: { fontSize: 12, lineHeight: 18, marginTop: 18 },
});
