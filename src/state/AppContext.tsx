import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { darkTheme, lightTheme, type ThemeMode } from '@/config/theme';
import { getDatabase, getSetting, setSetting } from '@/db/database';
import { backfillChatTitles } from '@/db/chats';
import { translate, type Language, type TranslationKey } from '@/localization';
import {
  getCloudConsent,
  setCloudConsent as persistCloudConsent,
  setUiLanguage as persistLanguage,
  type CloudConsent,
} from '@/core/security/consent';

export interface ConsentRequest {
  body: string;
  resolve: (allowed: boolean) => void;
}

interface AppContextValue {
  ready: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  theme: typeof lightTheme;
  language: Language;
  setLanguage: (language: Language) => Promise<void>;
  t: (key: TranslationKey) => string;
  cloudConsent: CloudConsent;
  setCloudConsent: (value: CloudConsent) => Promise<void>;
  onboarded: boolean;
  completeOnboarding: () => Promise<void>;
  userName: string;
  setUserName: (name: string) => Promise<void>;
  libraryVersion: number;
  refreshLibrary: () => void;
  consentPrompt: ConsentRequest | null;
  askCloudConsent: (body: string) => Promise<boolean>;
  answerConsentPrompt: (value: CloudConsent) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [language, setLanguageState] = useState<Language>('en');
  const [cloudConsent, setCloudConsentState] = useState<CloudConsent>('off');
  const [onboarded, setOnboarded] = useState(false);
  const [userName, setUserNameState] = useState('');
  const [libraryVersion, setLibraryVersion] = useState(0);
  const [consentPrompt, setConsentPrompt] = useState<ConsentRequest | null>(null);
  const consentPromptRef = useRef<ConsentRequest | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await getDatabase();
        await backfillChatTitles();
        const [mode, lang, consent, onboarding, name] = await Promise.all([
          AsyncStorage.getItem('themeMode'),
          getSetting('language', 'en'),
          getCloudConsent(),
          AsyncStorage.getItem('onboarded'),
          AsyncStorage.getItem('userName'),
        ]);
        if (mode === 'light' || mode === 'dark' || mode === 'system') setThemeModeState(mode);
        if (lang === 'bn' || lang === 'hi') setLanguageState(lang);
        setCloudConsentState(consent);
        setOnboarded(onboarding === '1');
        setUserNameState(name ?? '');
      } catch (error) {
        // A broken local database must not trap the app on the splash screen.
        console.warn('DocuChat startup warning:', error);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await AsyncStorage.setItem('themeMode', mode);
    if (mode !== 'system') Appearance.setColorScheme(mode);
  }, []);

  const setLanguage = useCallback(async (next: Language) => {
    setLanguageState(next);
    await persistLanguage(next);
  }, []);

  const setCloudConsent = useCallback(async (value: CloudConsent) => {
    setCloudConsentState(value);
    await persistCloudConsent(value);
  }, []);

  const askCloudConsent = useCallback((body: string) => new Promise<boolean>((resolve) => {
    if (consentPromptRef.current) consentPromptRef.current.resolve(false);
    const request = { body, resolve };
    consentPromptRef.current = request;
    setConsentPrompt(request);
  }), []);

  const answerConsentPrompt = useCallback(async (value: CloudConsent) => {
    const request = consentPromptRef.current;
    if (!request) return;
    consentPromptRef.current = null;
    setConsentPrompt(null);
    await setCloudConsent(value);
    request.resolve(value !== 'off');
  }, [setCloudConsent]);

  const completeOnboarding = useCallback(async () => {
    setOnboarded(true);
    await AsyncStorage.setItem('onboarded', '1');
  }, []);

  const setUserName = useCallback(async (name: string) => {
    const clean = name.trim();
    setUserNameState(clean);
    await AsyncStorage.setItem('userName', clean);
  }, []);

  const refreshLibrary = useCallback(() => setLibraryVersion((v) => v + 1), []);

  const theme = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
    ? darkTheme
    : lightTheme;
  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready, themeMode, setThemeMode, theme, language, setLanguage, t,
      cloudConsent, setCloudConsent, onboarded, completeOnboarding,
      userName, setUserName, libraryVersion, refreshLibrary,
      consentPrompt, askCloudConsent, answerConsentPrompt,
    }),
    [ready, themeMode, setThemeMode, theme, language, setLanguage, t, cloudConsent,
      setCloudConsent, onboarded, completeOnboarding, userName, setUserName,
      libraryVersion, refreshLibrary, consentPrompt, askCloudConsent, answerConsentPrompt]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
