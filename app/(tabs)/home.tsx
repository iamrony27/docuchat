import { useFocusEffect, router } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IconButton, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/BrandMark';
import { BrainGlyph } from '@/components/BrainGlyph';
import { EmptyState } from '@/components/EmptyState';
import { TonalTile } from '@/components/TonalTile';
import { BRAND } from '@/config/brand';
import { activeProvider } from '@/config/providers';
import { getStats, listDocuments } from '@/db/documents';
import { listChats } from '@/db/chats';
import type { AIProviderRecord, ChatRecord, DocumentRecord } from '@/core/types';
import { useApp } from '@/state/AppContext';

export default function HomeScreen() {
  const theme = useTheme();
  const { t, libraryVersion, language, userName } = useApp();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [stats, setStats] = useState({ total: 0, pages: 0, indexed: 0, pending: 0, failed: 0 });
  const [provider, setProvider] = useState<AIProviderRecord | null>(null);

  useFocusEffect(useCallback(() => {
    let alive = true;
    (async () => {
      const [docs, recentChats, summary, ai] = await Promise.all([
        listDocuments({ limit: 4 }),
        listChats(),
        getStats(),
        activeProvider(),
      ]);
      if (!alive) return;
      setDocuments(docs);
      setChats(recentChats.slice(0, 3));
      setStats(summary);
      setProvider(ai);
    })();
    return () => { alive = false; };
  }, [libraryVersion]));

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('goodMorning') : hour < 17 ? t('goodAfternoon') : t('goodEvening');

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <BrandMark size={44} />
        <IconButton
          icon="magnify"
          size={24}
          onPress={() => router.push('/search')}
          accessibilityLabel={t('search')}
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={[styles.greeting, { color: theme.colors.onSurface }]}>
          {greeting}{userName ? `, ${userName}` : ''}
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
          Chat with your documents using AI
        </Text>

        <View style={styles.tiles}>
          <TonalTile
            icon={<MaterialCommunityIcons name="chat-outline" size={36} color={BRAND.coral} />}
            label={t('chatWithDocs')}
            color={BRAND.blush}
            onPress={() => router.push('/(tabs)/chat')}
          />
          <TonalTile
            icon={<MaterialCommunityIcons name="upload-outline" size={36} color="#3B6BD6" />}
            label={t('uploadDocuments')}
            color={BRAND.sky}
            onPress={() => router.push('/upload')}
          />
          <TonalTile
            icon={<MaterialCommunityIcons name="folder-outline" size={36} color="#7955B8" />}
            label={t('myDocuments')}
            detail={String(stats.total)}
            color={BRAND.lavender}
            onPress={() => router.push('/(tabs)/documents')}
          />
          <TonalTile
            icon={<MaterialCommunityIcons name="layers-outline" size={36} color="#168B6A" />}
            label={t('collections')}
            color={BRAND.mint}
            onPress={() => router.push('/collections')}
          />
          <TonalTile
            icon={<MaterialCommunityIcons name="clock-outline" size={36} color="#B98200" />}
            label={t('recentChats')}
            detail={String(chats.length)}
            color={BRAND.butter}
            onPress={() => router.push('/chat-history')}
          />
          <TonalTile
            icon={<MaterialCommunityIcons name="robot-outline" size={36} color="#7955B8" />}
            label={t('aiProviders')}
            detail={provider ? (provider.apiKey ? t('connected') : t('notConfigured')) : t('notConfigured')}
            color={BRAND.lavender}
            onPress={() => router.push('/providers')}
          />
        </View>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>{t('knowledgeBase')}</Text>
          <TouchableOpacity onPress={() => router.push('/knowledge-base')}>
            <Text style={{ color: BRAND.coral, fontWeight: '700' }}>{t('viewAll')}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.statsPanel, { backgroundColor: theme.colors.surfaceVariant }]}>
          <View style={[styles.brainWatermark, { opacity: theme.dark ? 0.24 : 0.11 }]}>
            <BrainGlyph size={148} color={theme.dark ? '#9DBAF6' : BRAND.navy} />
          </View>
          <Stat tone="navy" label={t('totalDocuments')} value={stats.total} />
          <Stat tone="blue" label={t('totalPages')} value={stats.pages} />
          <Stat tone="success" label={t('indexed')} value={stats.indexed} />
          <Stat tone="warning" label={t('pending')} value={stats.pending} />
          <Stat tone="danger" label={t('failedCount')} value={stats.failed} />
        </View>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>{t('recentDocuments')}</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/documents')}>
            <Text style={{ color: BRAND.coral, fontWeight: '700' }}>{t('viewAll')}</Text>
          </TouchableOpacity>
        </View>
        {documents.length === 0 ? (
          <EmptyState
            title={t('noDocuments')}
            body={t('noDocumentsBody')}
            action={<IconButton icon="plus" mode="contained" onPress={() => router.push('/upload')} />}
          />
        ) : (
          documents.map((doc) => (
            <TouchableOpacity
              key={doc.id}
              style={[styles.docRow, { backgroundColor: theme.colors.surfaceVariant }]}
              onPress={() => router.push(`/document/${doc.id}`)}
            >
              <View style={[styles.fileBadge, { backgroundColor: doc.kind === 'image' ? BRAND.mint : BRAND.blush }]}>
                <MaterialCommunityIcons
                  name={doc.kind === 'image' ? 'image-outline' : doc.kind === 'docx' ? 'file-word-outline' : 'file-pdf-box'}
                  size={20}
                  color={doc.kind === 'image' ? BRAND.success : BRAND.coral}
                />
              </View>
              <View style={styles.docInfo}>
                <Text style={[styles.docName, { color: theme.colors.onSurface }]} numberOfLines={1}>{doc.name}</Text>
                <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>
                  {formatBytes(doc.size)} · {new Date(doc.importedAt).toLocaleDateString(language === 'bn' ? 'bn-BD' : language === 'hi' ? 'hi-IN' : 'en-US')}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.onSurfaceVariant} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

type StatTone = 'navy' | 'blue' | 'success' | 'warning' | 'danger';

const STAT_COLORS: Record<StatTone, { light: string; dark: string }> = {
  navy: { light: '#0B2047', dark: '#A9C4FF' },
  blue: { light: '#3B6BD6', dark: '#9DBAF6' },
  success: { light: '#0E8F60', dark: '#5FD3A8' },
  warning: { light: '#C98A00', dark: '#F5C451' },
  danger: { light: '#E04B3B', dark: '#FF8A7A' },
};

function Stat({ label, value, tone }: { label: string; value: number; tone: StatTone }) {
  const theme = useTheme();
  const color = theme.dark ? STAT_COLORS[tone].dark : STAT_COLORS[tone].light;
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.onSurfaceVariant }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 6 },
  scroll: { paddingHorizontal: 20, paddingBottom: 30 },
  greeting: { fontSize: 25, fontWeight: '800', marginTop: 12 },
  subtitle: { fontSize: 14, marginTop: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 22 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  statsPanel: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 24, padding: 16, gap: 12, position: 'relative', overflow: 'hidden' },
  brainWatermark: { position: 'absolute', right: -6, top: 2, pointerEvents: 'none' },
  stat: { width: '29%', minWidth: 88 },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2 },
  docRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 12, marginBottom: 8, gap: 12 },
  fileBadge: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  docInfo: { flex: 1 },
  docName: { fontSize: 14, fontWeight: '700' },
});
