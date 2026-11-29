import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, Checkbox, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { enqueueIndexing } from '@/core/jobs/backgroundIndexer';
import { setCloudConsent } from '@/core/security/consent';
import {
  pickPdfs,
  scanPdfsInFolder,
  stagePdf,
  type DevicePdf,
} from '@/core/storage/devicePdfScan';
import { deleteStoredFile, persistFile } from '@/core/storage/files';
import { findByHash, insertDocument, listDocuments } from '@/db/documents';
import type { DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function ScanPdfsScreen() {
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [files, setFiles] = useState<DevicePdf[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const [truncated, setTruncated] = useState(false);
  const [libraryNames, setLibraryNames] = useState<Set<string>>(new Set());

  const selectedCount = files.filter((f) => checked[f.uri]).length;

  const scan = async () => {
    setScanning(true);
    setMessage('Opening folder picker…');
    setFiles([]);
    setTruncated(false);
    try {
      const known = await listDocuments();
      setLibraryNames(new Set(known.map((doc) => doc.name.toLowerCase())));
      const { rootUri, files: picked } = await pickPdfs();
      if (!rootUri && !picked.length) {
        setMessage('Selection cancelled.');
        return;
      }

      let found = picked;
      let truncatedResult = false;
      if (rootUri) {
        setMessage('Scanning folder…');
        const result = await scanPdfsInFolder(rootUri, (count, scanned) => {
          setMessage(`Found ${count} PDF${count === 1 ? '' : 's'} · scanned ${scanned} items`);
        });
        found = result.pdfs;
        truncatedResult = result.truncated;
      }

      setFiles(found);
      setChecked(Object.fromEntries(found.map((pdf) => [pdf.uri, true])));
      setTruncated(truncatedResult);
      if (!found.length) {
        setMessage('No PDFs found.');
      }
    } catch (error) {
      Alert.alert('Scan failed', error instanceof Error ? error.message : String(error));
      setMessage('Scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const toggle = (uri: string) => {
    setChecked((prev) => ({ ...prev, [uri]: !prev[uri] }));
  };

  const importSelected = async () => {
    const selected = files.filter((pdf) => checked[pdf.uri]);
    if (!selected.length) return;

    setBusy(true);
    setMessage(`Importing ${selected.length} PDF${selected.length === 1 ? '' : 's'}…`);
    const docs: DocumentRecord[] = [];
    let duplicates = 0;
    let failures = 0;
    try {
      const known = await listDocuments();
      const knownHashes = new Set(known.map((doc) => doc.sha256));

      for (const pdf of selected) {
        let staged: string | null = null;
        try {
          staged = await stagePdf(pdf);
          const stored = await persistFile(staged, pdf.name);
          if (knownHashes.has(stored.sha256)) {
            duplicates += 1;
            continue;
          }
          knownHashes.add(stored.sha256);
          docs.push({
            id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            name: stored.name,
            originalName: pdf.name,
            uri: stored.uri,
            kind: 'pdf',
            mimeType: 'application/pdf',
            size: stored.size,
            sha256: stored.sha256,
            pageCount: 0,
            importedAt: Date.now(),
            status: 'queued',
            favorite: 0,
            textLength: 0,
          });
        } catch {
          failures += 1;
        } finally {
          if (staged) await deleteStoredFile(staged);
        }
      }

      for (const doc of docs) await insertDocument(doc);
      refreshLibrary();

      if (!docs.length) {
        Alert.alert('Nothing to import', 'All selected PDFs are already in the library or could not be read.');
        return;
      }

      const useCloud = await new Promise<boolean>((resolve) => {
        Alert.alert(
          t('cloudConsentTitle'),
          `${t('cloudConsentBody')}\n\n${docs.length} PDF${docs.length === 1 ? '' : 's'} selected.`,
          [
            { text: t('keepLocal'), style: 'cancel', onPress: () => resolve(false) },
            { text: t('allowOnce'), onPress: async () => { await setCloudConsent('once'); resolve(true); } },
            { text: t('alwaysAllow'), onPress: async () => { await setCloudConsent('always'); resolve(true); } },
          ]
        );
      });

      setMessage(
        `Indexing ${docs.length} PDF${docs.length === 1 ? '' : 's'} in the background — you can leave this screen.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ''}${failures ? ` ${failures} unreadable.` : ''}`
      );
      void enqueueIndexing(docs.map((doc) => doc.id), { allowCloudOcr: useCloud }).then((summary) => {
        if (!mounted.current) return;
        if (summary.failed.length) {
          setMessage(
            `${summary.succeeded.length} indexed, ${summary.failed.length} failed. Open Processing queue for details.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ''}`
          );
        } else {
          setMessage(
            `${summary.succeeded.length} PDF${summary.succeeded.length === 1 ? '' : 's'} indexed.${failures ? ` ${failures} unreadable.` : ''}`
          );
        }
      });
    } catch (error) {
      Alert.alert('Import failed', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <AppBar title="Scan device PDFs" />
      <View style={[styles.hero, { backgroundColor: BRAND.sky }]}>
        <MaterialCommunityIcons name="file-search-outline" size={44} color="#3B6BD6" />
        <Text style={[styles.heroTitle, { color: BRAND.navy }]}>Find PDFs on your device</Text>
        <Text style={styles.heroBody}>
          Choose a folder, review the list, then uncheck anything you don't want in the knowledge base.
        </Text>
      </View>

      {busy || scanning ? (
        <View style={styles.statusBox}>
          {scanning ? <ActivityIndicator color={BRAND.coral} style={styles.spinner} /> : null}
          {message ? <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 8 }}>{message}</Text> : null}
        </View>
      ) : message ? (
        <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>{message}</Text>
      ) : null}

      <Button
        mode="contained"
        icon="folder-search"
        onPress={scan}
        disabled={scanning || busy}
        style={styles.button}
      >
        Choose folder &amp; scan
      </Button>

      {files.length ? (
        <>
          <View style={styles.actions}>
            <Button onPress={() => setChecked(Object.fromEntries(files.map((pdf) => [pdf.uri, true])))}>
              Select all
            </Button>
            <Button onPress={() => setChecked({})}>Deselect all</Button>
          </View>
          <Text style={[styles.count, { color: theme.colors.onSurfaceVariant }]}>
            {selectedCount} of {files.length} selected
            {truncated ? ' · scan limit reached, narrow the folder for a full list' : ''}
          </Text>
          <FlatList
            style={styles.list}
            data={files}
            keyExtractor={(item) => item.uri}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
                onPress={() => toggle(item.uri)}
              >
                <Checkbox status={checked[item.uri] ? 'checked' : 'unchecked'} />
                <View style={styles.info}>
                  <Text style={[styles.name, { color: theme.colors.onSurface }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>
                    {formatBytes(item.size)}
                    {libraryNames.has(item.name.toLowerCase()) ? ' · already imported' : ''}
                  </Text>
                </View>
                <MaterialCommunityIcons name="file-pdf-box" size={20} color={BRAND.coral} />
              </TouchableOpacity>
            )}
          />
          <Button
            mode="contained"
            icon="database-plus"
            onPress={importSelected}
            disabled={!selectedCount || busy}
            style={styles.button}
          >
            Add {selectedCount} PDF{selectedCount === 1 ? '' : 's'} to knowledge base
          </Button>
        </>
      ) : null}
    </Screen>
  );
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

const styles = StyleSheet.create({
  screen: { paddingTop: 12, paddingBottom: 16 },
  hero: { borderRadius: 28, padding: 20, alignItems: 'center', marginBottom: 18 },
  heroTitle: { fontSize: 18, fontWeight: '800', marginTop: 10, textAlign: 'center' },
  heroBody: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6, color: '#40527A' },
  statusBox: { marginBottom: 12 },
  statusText: { fontSize: 13, marginBottom: 12 },
  spinner: { marginTop: 10 },
  button: { borderRadius: 18, marginBottom: 10 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  count: { fontSize: 12, marginBottom: 8 },
  list: { flex: 1, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 8, marginBottom: 6, gap: 4 },
  info: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700' },
});
