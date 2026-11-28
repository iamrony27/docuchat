import * as SecureStore from 'expo-secure-store';

const PREFIX = 'docuchat.provider.key.';

/** Android Keystore-backed storage for provider credentials. */
export async function saveProviderKey(providerId: string, key: string): Promise<void> {
  await SecureStore.setItemAsync(`${PREFIX}${providerId}`, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED });
}

export async function loadProviderKey(providerId: string): Promise<string> {
  return (await SecureStore.getItemAsync(`${PREFIX}${providerId}`)) ?? '';
}

export async function deleteProviderKey(providerId: string): Promise<void> {
  await SecureStore.deleteItemAsync(`${PREFIX}${providerId}`);
}
