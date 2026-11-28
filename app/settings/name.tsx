import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { AppBar } from '@/components/AppBar';
import { Screen } from '@/components/Screen';
import { useApp } from '@/state/AppContext';

export default function NameScreen() {
  const theme = useTheme();
  const { userName, setUserName } = useApp();
  const [name, setName] = useState(userName);

  const save = async () => {
    if (!name.trim()) return;
    await setUserName(name);
    router.back();
  };

  return (
    <Screen>
      <AppBar title="Your name" />
      <View style={[styles.panel, { backgroundColor: theme.colors.surfaceVariant }]}>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>How should DocuChat greet you?</Text>
        <Text style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
          Your name stays on this device and is used in your greeting and chat replies.
        </Text>
        <TextInput
          autoFocus
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={theme.colors.onSurfaceVariant}
          returnKeyType="done"
          onSubmitEditing={save}
          style={[styles.input, { color: theme.colors.onSurface, borderColor: theme.colors.onSurfaceVariant }]}
        />
      </View>
      <Button
        mode="contained"
        onPress={save}
        disabled={!name.trim()}
        style={styles.button}
      >
        Save name
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 22, padding: 18, marginTop: 14 },
  title: { fontSize: 17, fontWeight: '800' },
  hint: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginTop: 16,
  },
  button: { borderRadius: 18, marginTop: 20 },
});
