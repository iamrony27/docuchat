import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Button, Switch, useTheme } from 'react-native-paper';
import { PROVIDER_BRANDS, providerBrand } from '@/config/providerBrand';
import { PROTOCOL_DEFAULTS } from '@/config/providers';
import { saveProvider } from '@/db/providers';
import type { AIProviderRecord, ProviderProtocol } from '@/core/types';
import { router } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { ProviderLogo } from './ProviderLogo';

const PROTOCOLS: ProviderProtocol[] = Object.keys(PROVIDER_BRANDS) as ProviderProtocol[];

export function ProviderForm({ initial }: { initial?: AIProviderRecord }) {
  const theme = useTheme();
  const { refreshLibrary } = useApp();
  const [form, setForm] = useState<AIProviderRecord>(initial ?? {
    id: `provider_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    protocol: 'openai',
    baseUrl: '',
    modelId: '',
    apiKey: '',
    enabled: 1,
    isDefault: 0,
    createdAt: Date.now(),
  });
  const [showKey, setShowKey] = useState(false);
  const isBuiltInNvidia = form.id === 'nvidia-default';
  const set = (patch: Partial<AIProviderRecord>) => setForm((prev) => ({ ...prev, ...patch }));

  const changeProtocol = (protocol: ProviderProtocol) => {
    const defaults = PROTOCOL_DEFAULTS[protocol];
    const knownDefaults = Object.values(PROTOCOL_DEFAULTS);
    setForm((prev) => ({
      ...prev,
      protocol,
      baseUrl: !prev.baseUrl || knownDefaults.some((d) => d.baseUrl === prev.baseUrl)
        ? defaults.baseUrl
        : prev.baseUrl,
      modelId: !prev.modelId || knownDefaults.some((d) => d.modelId === prev.modelId)
        ? defaults.modelId
        : prev.modelId,
    }));
  };

  const save = async () => {
    if (!form.name.trim() || !form.baseUrl.trim() || !form.modelId.trim()) return;
    await saveProvider(form);
    refreshLibrary();
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>Protocol</Text>
      <View style={styles.protocolGrid}>
        {PROTOCOLS.map((protocol) => {
          const selected = form.protocol === protocol;
          return (
            <TouchableOpacity
              key={protocol}
              onPress={() => changeProtocol(protocol)}
              style={[
                styles.protocolOption,
                { backgroundColor: theme.colors.surfaceVariant },
                selected && styles.protocolSelected,
              ]}
            >
              <ProviderLogo protocol={protocol} size={28} />
              <Text
                style={[
                  styles.protocolName,
                  { color: theme.colors.onSurface },
                  selected && styles.protocolNameSelected,
                ]}
                numberOfLines={1}
              >
                {providerBrand(protocol).name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Field label="Name" value={form.name} onChange={(v) => set({ name: v })} theme={theme} />
      <Field label="Base URL" value={form.baseUrl} onChange={(v) => set({ baseUrl: v })} theme={theme} autoCapitalize="none" />
      <Field label="Model ID" value={form.modelId} onChange={(v) => set({ modelId: v })} theme={theme} autoCapitalize="none" />
      {isBuiltInNvidia ? (
        <Text style={[styles.builtInNote, { color: theme.colors.onSurfaceVariant }]}>
          Built-in NVIDIA provider — its API key is managed by the app and hidden.
        </Text>
      ) : (
        <>
          <Field
            label="API key"
            value={form.apiKey}
            onChange={(v) => set({ apiKey: v })}
            theme={theme}
            secure={!showKey}
            autoCapitalize="none"
          />
          <Button onPress={() => setShowKey(!showKey)}>{showKey ? 'Hide key' : 'Show key'}</Button>
        </>
      )}
      <Field label="Custom headers (JSON)" value={form.headersJson ?? ''} onChange={(v) => set({ headersJson: v })} theme={theme} multiline />
      <Field label="Extra parameters (JSON)" value={form.paramsJson ?? ''} onChange={(v) => set({ paramsJson: v })} theme={theme} multiline />
      <View style={styles.switchRow}>
        <Text style={{ color: theme.colors.onSurface }}>Active</Text>
        <Switch value={Boolean(form.enabled)} onValueChange={(v) => set({ enabled: v ? 1 : 0 })} />
      </View>
      <View style={styles.switchRow}>
        <Text style={{ color: theme.colors.onSurface }}>Set as default</Text>
        <Switch value={Boolean(form.isDefault)} onValueChange={(v) => set({ isDefault: v ? 1 : 0 })} />
      </View>
      <Button mode="contained" onPress={save} style={styles.save} contentStyle={styles.saveContent}>Save provider</Button>
    </ScrollView>
  );
}

function Field({ label, value, onChange, theme, secure, autoCapitalize, multiline }: {
  label: string; value: string; onChange: (v: string) => void; theme: any;
  secure?: boolean; autoCapitalize?: 'none'; multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 13, marginBottom: 4 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        secureTextEntry={secure}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        style={[styles.input, { color: theme.colors.onSurface, backgroundColor: theme.colors.surfaceVariant }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 30 },
  label: { fontSize: 13, marginTop: 14, marginBottom: 4 },
  protocolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  protocolOption: {
    width: '31%',
    minHeight: 66,
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  protocolSelected: { borderColor: '#FF563F' },
  protocolName: { fontSize: 11, fontWeight: '700' },
  protocolNameSelected: { color: '#FF563F' },
  field: { marginTop: 12 },
  builtInNote: { fontSize: 13, lineHeight: 19, marginTop: 16 },
  input: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  save: { borderRadius: 18, marginTop: 22 },
  saveContent: { height: 50 },
});
