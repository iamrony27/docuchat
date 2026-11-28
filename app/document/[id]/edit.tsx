import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, SegmentedButtons, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { getDocument, getPages, updatePageText } from '@/db/documents';
import type { PageRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function EditDocument() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { refreshLibrary } = useApp();
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [name, setName] = useState('');
  const [fontSize, setFontSize] = useState(15);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left');

  useEffect(() => {
    getPages(id!).then(setPages);
    getDocument(id!).then((doc) => setName(doc?.name ?? ''));
  }, [id]);

  const save = async () => {
    for (const page of pages) await updatePageText(page.id, page.text);
    refreshLibrary();
    Alert.alert('Saved', 'Extracted text was updated. Re-run indexing to refresh search.');
  };

  return (
    <Screen>
      <AppBar title="Edit extracted text" />
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Font size</Text>
      <SegmentedButtons
        value={String(fontSize)}
        onValueChange={(v) => setFontSize(Number(v))}
        buttons={[
          { value: '13', label: 'Small' },
          { value: '15', label: 'Normal' },
          { value: '18', label: 'Large' },
        ]}
      />
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Alignment</Text>
      <SegmentedButtons
        value={align}
        onValueChange={(v) => setAlign(v as typeof align)}
        buttons={[
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Center' },
          { value: 'right', label: 'Right' },
        ]}
      />
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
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
      </ScrollView>
      <Button mode="contained" onPress={save} style={styles.save}>Save changes</Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 14, marginBottom: 6, fontSize: 13 },
  list: { marginTop: 14, flex: 1 },
  page: { borderRadius: 20, padding: 14, marginBottom: 10 },
  input: { minHeight: 120 },
  save: { borderRadius: 18, marginTop: 12 },
});
