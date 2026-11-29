import { useLocalSearchParams, router } from 'expo-router';
import * as Print from 'expo-print';
import React, { useState } from 'react';
import { Alert, Image, StyleSheet, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Button, SegmentedButtons, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { File } from 'expo-file-system';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { processDocument } from '@/core/jobs/pipeline';
import { getCloudConsent } from '@/core/security/consent';
import { getDocumentsDir } from '@/core/storage/files';
import { insertDocument } from '@/db/documents';
import type { DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

type Filter = 'color' | 'grayscale' | 'bw';
const FILTER_CSS: Record<Filter, string> = {
  color: 'none',
  grayscale: 'grayscale(100%) contrast(115%)',
  bw: 'grayscale(100%) contrast(180%) brightness(105%)',
};

export default function ScannerEditor() {
  const params = useLocalSearchParams<{ pages?: string }>();
  const theme = useTheme();
  const { t, askCloudConsent } = useApp();
  const initial = (() => { try { return JSON.parse(params.pages ?? '[]') as string[]; } catch { return []; } })();
  const [pages, setPages] = useState<string[]>(initial.filter((p) => p.endsWith('.jpg') || p.endsWith('.jpeg') || p.endsWith('.png') || p.startsWith('data:image')));
  const [filter, setFilter] = useState<Filter>('color');
  const [saving, setSaving] = useState(false);

  const move = (index: number, direction: -1 | 1) => {
    const next = [...pages];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setPages(next);
  };

  const createPdf = async () => {
    if (!pages.length) return;
    setSaving(true);
    try {
      const images = await Promise.all(pages.map(async (uri) => {
        const base64 = await new File(uri).base64();
        const mime = uri.endsWith('.png') ? 'image/png' : 'image/jpeg';
        return `<div class="page"><img src="data:${mime};base64,${base64}" style="filter:${FILTER_CSS[filter]}"/></div>`;
      }));
      const html = `<html><head><style>
        body { margin: 0; } .page { width: 100%; page-break-after: always; text-align: center; }
        img { width: 100%; object-fit: contain; } .page:last-child { page-break-after: auto; }
      </style></head><body>${images.join('')}</body></html>`;
      const printed = await Print.printToFileAsync({ html, width: 595, height: 842 });
      const target = new File(getDocumentsDir(), `Scan_${Date.now()}.pdf`);
      await new File(printed.uri).copy(target);
      const doc: DocumentRecord = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        name: target.name,
        originalName: target.name,
        uri: target.uri,
        kind: 'pdf',
        mimeType: 'application/pdf',
        size: target.info().size ?? 0,
        sha256: await target.digest('SHA-256'),
        pageCount: pages.length,
        importedAt: Date.now(),
        status: 'queued',
        favorite: 0,
        textLength: 0,
      };
      await insertDocument(doc);
      let indexed = true;
      let detail = '';
      try {
        const consent = await getCloudConsent();
        const allowCloudOcr = consent === 'off'
          ? await askCloudConsent(`${t('cloudConsentBody')}\n\n1 scanned document.`)
          : true;
        await processDocument(doc.id, { allowCloudOcr });
      } catch (error) {
        indexed = false;
        detail = error instanceof Error ? error.message : String(error);
      }
      Alert.alert(
        indexed ? 'Scan saved' : 'Scan saved, indexing failed',
        indexed
          ? 'Your scanned PDF was saved and indexed.'
          : `The PDF was saved, but indexing failed: ${detail}`,
        [{ text: 'OK', onPress: () => router.push('/(tabs)/documents') }]
      );
    } catch (error) {
      Alert.alert('Could not create PDF', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scroll={false}>
      <AppBar title="Review scan" />
      <SegmentedButtons
        value={filter}
        onValueChange={(v) => setFilter(v as Filter)}
        buttons={[
          { value: 'color', label: 'Color' },
          { value: 'grayscale', label: 'Gray' },
          { value: 'bw', label: 'B & W' },
        ]}
      />
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {pages.map((uri, index) => (
          <View key={`${uri}-${index}`} style={[styles.page, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Image source={{ uri }} style={styles.thumb} resizeMode="contain" />
            <View style={styles.pageActions}>
              <Text style={{ color: theme.colors.onSurface, fontWeight: '700' }}>Page {index + 1}</Text>
              <MaterialCommunityIcons name="arrow-up" size={20} color={theme.colors.onSurfaceVariant} onPress={() => move(index, -1)} />
              <MaterialCommunityIcons name="arrow-down" size={20} color={theme.colors.onSurfaceVariant} onPress={() => move(index, 1)} />
              <MaterialCommunityIcons name="delete-outline" size={20} color={BRAND.danger} onPress={() => setPages(pages.filter((_, i) => i !== index))} />
            </View>
          </View>
        ))}
      </ScrollView>
      <Button mode="contained" loading={saving} disabled={saving || !pages.length} onPress={createPdf} style={styles.button} contentStyle={styles.buttonContent}>
        Save as PDF & index
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 14 },
  page: { borderRadius: 20, padding: 10, marginBottom: 10, alignItems: 'center' },
  thumb: { width: '100%', height: 230 },
  pageActions: { flexDirection: 'row', alignItems: 'center', gap: 16, width: '100%', paddingHorizontal: 8, marginTop: 6 },
  button: { borderRadius: 18, marginTop: 10 },
  buttonContent: { height: 50 },
});
