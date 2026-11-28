import { router } from 'expo-router';
import Constants from 'expo-constants';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/BrandMark';
import { ProviderLogo } from '@/components/ProviderLogo';
import { BRAND } from '@/config/brand';
import { useApp } from '@/state/AppContext';

const version = Constants.expoConfig?.version ?? '0.1.0';
const versionCode = (Constants.expoConfig?.android as { versionCode?: number } | undefined)?.versionCode ?? 1;

const GROUPS: {
  title: 'appearance' | 'language' | 'privacy' | 'storage' | 'about';
  icon: string;
  color: string;
  route: string;
  detail?: string;
}[] = [
  { title: 'appearance', icon: 'palette-outline', color: BRAND.lavender, route: '/settings/appearance' },
  { title: 'language', icon: 'translate', color: BRAND.sky, route: '/settings/language' },
  { title: 'privacy', icon: 'shield-check-outline', color: BRAND.mint, route: '/settings/privacy' },
  { title: 'storage', icon: 'harddisk', color: BRAND.butter, route: '/settings/storage' },
  { title: 'about', icon: 'information-outline', color: BRAND.blush, route: '/settings/about' },
];

export default function SettingsTab() {
  const theme = useTheme();
  const { t, userName } = useApp();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t('settings')}</Text>
        <BrandMark size={40} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity
          style={[styles.providerRow, { backgroundColor: BRAND.navy }]}
          onPress={() => router.push('/providers')}
        >
          <ProviderLogo protocol="nvidia" size={36} />
          <View style={styles.providerText}>
            <Text style={styles.providerTitle}>{t('aiProviders')}</Text>
            <Text style={styles.providerSub}>NVIDIA · Nemotron 120B Super · {t('connected')}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.providerRow, { backgroundColor: theme.colors.surfaceVariant, marginTop: 10 }]}
          onPress={() => router.push('/knowledge-base')}
        >
          <MaterialCommunityIcons name="database-outline" size={24} color={BRAND.coral} />
          <View style={styles.providerText}>
            <Text style={[styles.providerTitle, { color: theme.colors.onSurface }]}>{t('knowledgeBase')}</Text>
            <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 12 }}>{t('processingQueue')}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.onSurfaceVariant} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.row, styles.nameRow, { backgroundColor: theme.colors.surfaceVariant }]}
          onPress={() => router.push('/settings/name')}
        >
          <View style={[styles.icon, { backgroundColor: BRAND.blush }]}>
            <MaterialCommunityIcons name="account-outline" size={21} color={BRAND.navy} />
          </View>
          <Text style={[styles.rowLabel, { color: theme.colors.onSurface }]}>
            {userName ? `Your name · ${userName}` : 'Set your name'}
          </Text>
          <MaterialCommunityIcons name="pencil-outline" size={18} color={theme.colors.onSurfaceVariant} />
        </TouchableOpacity>

        <Text style={[styles.section, { color: theme.colors.onSurface }]}>Preferences</Text>
        {GROUPS.map((group) => (
          <TouchableOpacity
            key={group.title}
            style={[styles.row, { backgroundColor: theme.colors.surfaceVariant }]}
            onPress={() => router.push(group.route)}
          >
            <View style={[styles.icon, { backgroundColor: group.color }]}>
              <MaterialCommunityIcons name={group.icon as any} size={21} color={BRAND.navy} />
            </View>
            <Text style={[styles.rowLabel, { color: theme.colors.onSurface }]}>{t(group.title)}</Text>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.colors.onSurfaceVariant} />
          </TouchableOpacity>
        ))}
        <Text style={[styles.version, { color: theme.colors.onSurfaceVariant }]}>
          DocuChat v{version} ({versionCode})
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 },
  title: { fontSize: 26, fontWeight: '800' },
  scroll: { paddingHorizontal: 20, paddingBottom: 24 },
  providerRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, padding: 16, gap: 12, marginTop: 14 },
  providerText: { flex: 1 },
  providerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  providerSub: { color: '#C9D5EE', fontSize: 12, marginTop: 2 },
  section: { fontSize: 17, fontWeight: '800', marginTop: 26, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 12, marginBottom: 8, gap: 12 },
  nameRow: { marginTop: 14 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  version: { textAlign: 'center', fontSize: 12, marginTop: 26, marginBottom: 8 },
});
