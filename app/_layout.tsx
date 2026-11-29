import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { GITHUB_REPO_URL } from '@/config/support';
import { markRepoStarred, shouldPromptForStar } from '@/core/support/starPrompt';
import { ProcessingBanner } from '@/components/ProcessingBanner';
import { ConsentDialog } from '@/components/ConsentDialog';
import { AppProvider, useApp } from '@/state/AppContext';

function RootNavigator() {
  const { theme, ready, onboarded } = useApp();
  const starPromptChecked = useRef(false);

  useEffect(() => {
    if (!ready || !onboarded || starPromptChecked.current) return;
    starPromptChecked.current = true;
    shouldPromptForStar()
      .then((due) => {
        if (!due) return;
        Alert.alert(
          'Support DocuChat',
          'If DocuChat is useful to you, please star it on GitHub. Asked once a week until you do.',
          [
            { text: 'Maybe later' },
            { text: "I've starred it", onPress: () => { void markRepoStarred(); } },
            { text: 'Star on GitHub', onPress: () => { void Linking.openURL(GITHUB_REPO_URL); } },
          ]
        );
      })
      .catch(() => { /* A prompt should never block the app. */ });
  }, [ready, onboarded]);

  return (
    <PaperProvider theme={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'slide_from_right',
          statusBarBackgroundColor: theme.colors.background,
          statusBarStyle: theme.dark ? 'light' : 'dark',
          statusBarTranslucent: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="search" />
        <Stack.Screen name="upload" />
        <Stack.Screen name="scanner" />
        <Stack.Screen name="scanner-editor" />
        <Stack.Screen name="document/[id]" />
        <Stack.Screen name="document/[id]/edit" />
        <Stack.Screen name="collections" />
        <Stack.Screen name="collection/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="chat-history" />
        <Stack.Screen name="providers/index" />
        <Stack.Screen name="providers/add" />
        <Stack.Screen name="providers/[id]" />
        <Stack.Screen name="providers/[id]/test" />
        <Stack.Screen name="knowledge-base" />
        <Stack.Screen name="processing-queue" />
        <Stack.Screen name="settings/appearance" />
        <Stack.Screen name="settings/language" />
        <Stack.Screen name="settings/privacy" />
        <Stack.Screen name="settings/storage" />
        <Stack.Screen name="settings/about" />
        <Stack.Screen name="settings/name" />
        <Stack.Screen name="rename" />
      </Stack>
      <ProcessingBanner />
      <ConsentDialog />
    </PaperProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
