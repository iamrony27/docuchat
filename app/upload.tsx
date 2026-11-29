import { getDocumentAsync } from 'expo-document-picker';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { enqueueIndexing } from '@/core/jobs/backgroundIndexer';
import { findByHash, insertDocument } from '@/db/documents';
import { persistFile, isSupported } from '@/core/storage/files';
import { setCloudConsent } from '@/core/security/consent';
import type { DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function UploadScreen() {
  const theme = useTheme();
  const { t, refreshLibrary } = useApp();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const pick = async () => {
    try {
      const result = await getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const assets = result.assets.filter((asset) =>
        isSupported(asset.name ?? 'document', asset.mimeType ?? undefined)
      );
      const unsupported = result.assets.length - assets.length;
      if (!assets.length) {
        Alert.alert('Unsupported files', 'Choose PDF, JPG, PNG, WEBP or DOCX files.');
        return;
      }
      const docs: DocumentRecord[] = [];
      let duplicates = 0;
      for (const asset of assets) {
        const stored = await persistFile(asset.uri, asset.name ?? 'document');
        const existing = await findByHash(stored.sha256);
        if (existing) {
          duplicates += 1;
          continue;
        }
        docs.push({
          id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          name: stored.name,
          originalName: asset.name ?? stored.name,
          uri: stored.uri,
          kind: isSupported(stored.name) ? (stored.name.toLowerCase().endsWith('.pdf') ? 'pdf' : stored.name.toLowerCase().endsWith('.docx') ? 'docx' : 'image') : 'unknown',
          mimeType: asset.mimeType ?? 'application/octet-stream',
          size: stored.size,
          sha256: stored.sha256,
          pageCount: 0,
          importedAt: Date.now(),
          status: 'queued',
          favorite: 0,
          textLength: 0,
        });
      }
      for (const doc of docs) await insertDocument(doc);
      refreshLibrary();

      const useCloud = await new Promise<boolean>((resolve) => {
        Alert.alert(
          t('cloudConsentTitle'),
          `${t('cloudConsentBody')}\n\n${docs.length} document(s) selected.`,
          [
            { text: t('keepLocal'), style: 'cancel', onPress: () => resolve(false) },
            { text: t('allowOnce'), onPress: async () => { await setCloudConsent('once'); resolve(true); } },
            { text: t('alwaysAllow'), onPress: async () => { await setCloudConsent('always'); resolve(true); } },
          ]
        );
      });

      setMessage(
        `Indexing ${docs.length} document(s) in the background — you can leave this screen.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ''}${unsupported ? ` ${unsupported} unsupported skipped.` : ''}`
      );
      void enqueueIndexing(docs.map((d) => d.id), { allowCloudOcr: useCloud }).then((summary) => {
        if (!mounted.current) return;
        if (summary.failed.length) {
          setMessage(
            `${summary.succeeded.length} indexed, ${summary.failed.length} failed. Open Processing queue for details.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ''}`
          );
        } else {
          setMessage(
            `${summary.succeeded.length} document(s) indexed.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ''}${unsupported ? ` ${unsupported} unsupported skipped.` : ''}`
          );
        }
      });
    } catch (error) {
      setBusy(false);
      Alert.alert('Import failed', error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Screen>
      <AppBar title={t('uploadDocuments')} />
      <View style={[styles.hero, { backgroundColor: BRAND.sky }]}>
        <MaterialCommunityIcons name="cloud-upload-outline" size={52} color="#3B6BD6" />
        <Text style={[styles.heroTitle, { color: BRAND.navy }]}>Bring your documents in</Text>
        <Text style={[styles.heroBody, { color: '#40527A' }]}>{t('uploadHint')}</Text>
      </View>
      {message ? (
        <View style={styles.progressBox}>
          <Text style={{ color: theme.colors.onSurfaceVariant }}>{message}</Text>
        </View>
      ) : null}
      <Button mode="contained" icon="file-multiple" onPress={pick} style={[styles.button, styles.coralButton]} contentStyle={styles.buttonContent} labelStyle={styles.buttonLabel}>
        Choose files
      </Button>
      <Button mode="contained" icon="file-search" onPress={() => router.push('/scan-pdfs')} style={[styles.button, styles.coralButton]} labelStyle={styles.buttonLabel}>
        Scan device PDFs
      </Button>
      <Button mode="contained" icon="camera" onPress={() => router.push('/scanner')} style={[styles.button, styles.coralButton]} labelStyle={styles.buttonLabel}>
        {t('scanDocument')}
      </Button>
      <Text style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
        Supported: PDF, JPG, JPEG, PNG, WEBP, DOCX. Originals are copied to app-private storage and never modified.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, padding: 24, alignItems: 'center', marginTop: 12, marginBottom: 22 },
  heroTitle: { fontSize: 20, fontWeight: '800', marginTop: 12 },
  heroBody: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  progressBox: { marginBottom: 16 },
  progress: { height: 8, borderRadius: 4 },
  button: { borderRadius: 18, marginBottom: 12 },
  coralButton: { backgroundColor: BRAND.coral },
  buttonLabel: { color: '#FFFFFF' },
  buttonContent: { height: 52 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 8 },
});
