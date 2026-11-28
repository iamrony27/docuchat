import { getSetting, setSetting } from '@/db/database';

export type CloudConsent = 'off' | 'once' | 'always';

export async function getCloudConsent(): Promise<CloudConsent> {
  const value = await getSetting('cloudConsent', 'off');
  return value === 'always' || value === 'once' ? value : 'off';
}

export async function setCloudConsent(value: CloudConsent): Promise<void> {
  await setSetting('cloudConsent', value);
}

export async function cloudEnabled(): Promise<boolean> {
  return (await getCloudConsent()) !== 'off';
}

/** "once" is consumed after a single request, keeping cloud use minimal. */
export async function consumeOneTimeConsent(): Promise<void> {
  if ((await getCloudConsent()) === 'once') await setCloudConsent('off');
}

export async function getUiLanguage(): Promise<'en' | 'bn' | 'hi'> {
  const value = await getSetting('language', 'en');
  return value === 'bn' || value === 'hi' ? value : 'en';
}

export async function setUiLanguage(language: 'en' | 'bn' | 'hi'): Promise<void> {
  await setSetting('language', language);
}
