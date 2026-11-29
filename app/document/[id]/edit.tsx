import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, SegmentedButtons, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { reprocessDocument } from '@/core/jobs/pipeline';
import { getPages, updatePageText } from '@/db/documents';
import type { PageRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function EditDocument() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { refreshLibrary } = useApp();
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [fontSize, setFontSize] = useState(15);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPages(id!).then(setPages);
  }, [id]);

  const save = async () => {
    if (!id) return;
    setSaving(true);
    try {
      for (const page of pages) await updatePageText(page.id, page.text);
      // Rebuild chunks from the edited text so search reflects the correction.
      await reprocessDocument(id, { allowCloudOcr: false });
      refreshLibrary();
      Alert.alert('Saved', 'Extracted text was updated and the search index was refreshed.');
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <AppBar title="Edit extracted text" />
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Editor text size</Text>
      <SegmentedButtons
        value={String(fontSize)}
        onValueChange={(v) => setFontSize(Number(v))}
        buttons={[
          { value: '13', label: 'Small' },
          { value: '15', label: 'Normal' },
          { value: '18', label: 'Large' },
        ]}
      />
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Editor alignment</Text>
      <SegmentedButtons
        value={align}
        onValueChange={(v) => setAlign(v as typeof align)}
        buttons={[
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Center' },
          { value: 'right', label: 'Right' },
        ]}
      />
      <View style={styles.list}>
        {pages.map((page, index) => (
          <View key={page.id} style={[styles.page, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Text style={{ color: BRAND.coral, fontWeight: '800', marginBottom: 8 }}>Page {page.pageNumber}</Text>
            <TextInput
              multiline
              value={page.text}
              textAlign={align}
              style={[styles.input, { color: theme.colors.onSurface, fontSize, lineHeight: fontSize * 1.5 }]}
              onChangeText={(text) => setPages(pages.map((p, i) => i === index ? { ...p, text } : p))}
            />
          </View>
        ))}
        {pages.length === 0 ? (
          <Text style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 24 }}>
            No extracted text is available yet. Run indexing first.
          </Text>
        ) : null}
      </View>
      <Button
        mode="contained"
        onPress={save}
        loading={saving}
        disabled={saving || pages.length === 0}
        style={styles.save}
      >
        Save changes
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 14, marginBottom: 6, fontSize: 13 },
  list: { marginTop: 14 },
  page: { borderRadius: 20, padding: 14, marginBottom: 10 },
  input: { minHeight: 120 },
  save: { borderRadius: 18, marginTop: 12 },
});
