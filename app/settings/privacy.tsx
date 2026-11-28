import { router } from 'expo-router';
import React from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { BRAND } from '@/config/brand';
import { clearAllChats } from '@/db/chats';
import { clearLearnedKnowledge } from '@/db/learning';
import { listDocuments } from '@/db/documents';
import { deleteDocument } from '@/db/documents';
import { deleteStoredFile } from '@/core/storage/files';
import { useApp } from '@/state/AppContext';
import type { CloudConsent } from '@/core/security/consent';

export default function PrivacySettings() {
  const theme = useTheme();
  const { cloudConsent, setCloudConsent, refreshLibrary, t } = useApp();
  return (
    <Screen>
      <AppBar title={t('privacy')} />
      <View style={[styles.hero, { backgroundColor: BRAND.mint }]}>
        <MaterialCommunityIcons name="shield-check-outline" size={44} color={BRAND.success} />
        <Text style={[styles.title, { color: BRAND.navy }]}>Local-first by design</Text>
        <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>
          Documents, extracted text and the search index stay in app-private storage. Cloud AI requires explicit consent and receives only short excerpts.
        </Text>
      </View>
      <View style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}>
        <View style={styles.info}>
          <Text style={{ color: theme.colors.onSurface, fontWeight: '700' }}>Cloud AI</Text>
          <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>
            Send relevant excerpts to your configured provider for answers and OCR.
          </Text>
        </View>
        <Switch
          value={cloudConsent === 'always'}
          onValueChange={(v) => setCloudConsent(v ? 'always' : 'off')}
        />
      </View>
      <Button onPress={() => setCloudConsent('once' as CloudConsent)}>
        Allow cloud for the next request only
      </Button>
      <Button icon="chat-remove-outline" onPress={() => Alert.alert('Clear chat history', 'This deletes all conversations.', [
        { text: t('cancel'), style: 'cancel' },
        { text: t('delete'), style: 'destructive', onPress: () => clearAllChats().then(() => { refreshLibrary(); router.back(); }) },
      ])}>{t('clearChatHistory')}</Button>
      <Button icon="brain-off-outline" onPress={() => Alert.alert(t('clearLearned'), 'Remove all locally saved corrections and feedback?', [
        { text: t('cancel'), style: 'cancel' },
        { text: t('delete'), style: 'destructive', onPress: () => clearLearnedKnowledge().then(() => router.back()) },
      ])}>{t('clearLearned')}</Button>
      <Button icon="delete-forever-outline" textColor={BRAND.danger} onPress={() => Alert.alert('Delete all documents', 'This permanently removes all documents and their indexes.', [
        { text: t('cancel'), style: 'cancel' },
        { text: t('delete'), style: 'destructive', onPress: async () => {
          const docs = await listDocuments();
          for (const doc of docs) { await deleteStoredFile(doc.uri); await deleteDocument(doc.id); }
          refreshLibrary();
          router.back();
        } },
      ])}>Delete all documents</Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, alignItems: 'center', marginTop: 12 },
  title: { fontSize: 18, fontWeight: '800', marginTop: 10 },
  body: { fontSize: 13, marginTop: 6, lineHeight: 19, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 14, marginTop: 20 },
  info: { flex: 1 },
});
