import { useLocalSearchParams, router } from 'expo-router';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button, IconButton, SegmentedButtons, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { processDocument } from '@/core/jobs/pipeline';
import { deleteStoredFile } from '@/core/storage/files';
import { exportPdfToUri } from '@/core/export/pdf';
import { exportDocxToUri } from '@/core/export/docx';
import { getCloudConsent } from '@/core/security/consent';
import {
  deleteDocument, getDocument, getPages, toggleFavorite,
} from '@/db/documents';
import type { DocumentRecord, PageRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function DocumentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [mode, setMode] = useState<'original' | 'recreated'>('original');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    getDocument(id).then(setDoc);
    getPages(id).then(setPages);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!doc) return <Screen><AppBar title="Document" /><Text style={{ color: theme.colors.onSurface }}>Loading…</Text></Screen>;

  const openOriginal = async () => {
    const file = new File(doc.uri);
    if (await file.canPreview()) await file.preview();
    else if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(doc.uri);
    else Alert.alert('No viewer', 'No app is available to open this file.');
  };

  const exportAs = async (format: 'pdf' | 'docx') => {
    try {
      setBusy(true);
      const dir = new File(doc.uri).parentDirectory;
      const name = `${doc.name.replace(/\.[^.]+$/, '')}_recreated.${format}`;
      const target = new File(dir, name);
      if (format === 'pdf') await exportPdfToUri({ title: doc.name, pages, includePageNumbers: true }, target.uri);
      else await exportDocxToUri(doc.name, pages, target.uri);
      await Sharing.shareAsync(target.uri);
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };

  const retry = async () => {
    setBusy(true);
    try {
      const consent = await getCloudConsent();
      await processDocument(doc.id, { allowCloudOcr: consent !== 'off' });
      load();
      refreshLibrary();
    } catch (error) {
      Alert.alert('Retry failed', error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };

  return (
    <Screen>
      <AppBar
        title={doc.name}
        right={<IconButton icon={doc.favorite ? 'star' : 'star-outline'} iconColor={doc.favorite ? BRAND.coral : undefined} onPress={async () => { await toggleFavorite(doc.id); load(); refreshLibrary(); }} />}
      />
      <SegmentedButtons
        value={mode}
        onValueChange={(v) => setMode(v as 'original' | 'recreated')}
        buttons={[
          { value: 'original', label: 'Original / Clean Scan' },
          { value: 'recreated', label: 'Recreated Document' },
        ]}
      />
      {mode === 'original' ? (
        <TouchableOpacity style={[styles.preview, { backgroundColor: theme.colors.surfaceVariant }]} onPress={openOriginal}>
          <MaterialCommunityIcons name="file-document-outline" size={64} color={BRAND.coral} />
          <Text style={[styles.previewText, { color: theme.colors.onSurface }]}>Tap to open original</Text>
          <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>{doc.pageCount} page(s) · {formatBytes(doc.size)}</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.recreated}>
          {pages.map((page) => (
            <View key={page.id} style={[styles.page, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text style={{ color: BRAND.coral, fontWeight: '800', marginBottom: 8 }}>Page {page.pageNumber}</Text>
              <Text style={{ color: theme.colors.onSurface, lineHeight: 20 }}>{page.text || 'No extracted text on this page.'}</Text>
            </View>
          ))}
          <Button onPress={() => router.push(`/document/${doc.id}/edit`)}>Edit extracted text</Button>
        </View>
      )}

      <View style={[styles.meta, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Meta label="Status" value={doc.status} color={theme.colors.onSurfaceVariant} />
        <Meta label="Type" value={doc.kind.toUpperCase()} color={theme.colors.onSurfaceVariant} />
        <Meta label="Pages" value={String(doc.pageCount)} color={theme.colors.onSurfaceVariant} />
        <Meta label="Imported" value={new Date(doc.importedAt).toLocaleString()} color={theme.colors.onSurfaceVariant} />
        <Meta label="Text length" value={`${doc.textLength} chars`} color={theme.colors.onSurfaceVariant} />
        {doc.error ? <Text style={{ color: BRAND.danger, marginTop: 8 }}>{doc.error}</Text> : null}
      </View>

      <View style={styles.actions}>
        <Button mode="contained" icon="share-variant" loading={busy} onPress={() => exportAs('pdf')} style={styles.action}>PDF</Button>
        <Button icon="file-word-outline" disabled={busy} onPress={() => exportAs('docx')} style={styles.action}>DOCX</Button>
        <Button icon="refresh" disabled={busy} onPress={retry} style={styles.action}>{t('retry')}</Button>
      </View>
      <Button
        icon="delete-outline"
        textColor={BRAND.danger}
        onPress={() => Alert.alert(t('delete'), `Delete ${doc.name}?`, [
          { text: t('cancel'), style: 'cancel' },
          { text: t('delete'), style: 'destructive', onPress: async () => {
            await deleteStoredFile(doc.uri);
            await deleteDocument(doc.id);
            refreshLibrary();
            router.back();
          } },
        ])}
      >
        {t('delete')}
      </Button>
      <Button onPress={() => router.push({ pathname: '/rename', params: { kind: 'document', id: doc.id, current: doc.name } })}>
        {t('rename')}
      </Button>
    </Screen>
  );
}

function Meta({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.metaRow}>
      <Text style={[styles.metaLabel, { color }]}>{label}</Text>
      <Text style={styles.metaValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}
function formatBytes(size: number) { return size < 1048576 ? `${(size / 1024).toFixed(0)} KB` : `${(size / 1048576).toFixed(1)} MB`; }

const styles = StyleSheet.create({
  preview: { borderRadius: 24, padding: 36, alignItems: 'center', marginTop: 14 },
  previewText: { fontSize: 16, fontWeight: '700', marginTop: 12 },
  recreated: { gap: 10, marginTop: 14 },
  page: { borderRadius: 20, padding: 16 },
  meta: { borderRadius: 22, padding: 16, marginTop: 18 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  metaLabel: { color: '#6B7890', fontSize: 13 },
  metaValue: { fontWeight: '700', fontSize: 13, maxWidth: '65%' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 18 },
  action: { flex: 1 },
});
