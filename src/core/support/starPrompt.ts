import AsyncStorage from '@react-native-async-storage/async-storage';
import { STAR_PROMPT_INTERVAL_MS } from '@/config/support';

const STARRED_KEY = 'githubRepoStarred';
const LAST_PROMPT_KEY = 'githubStarPromptAt';

export async function hasStarredRepo(): Promise<boolean> {
  return (await AsyncStorage.getItem(STARRED_KEY)) === '1';
}

export async function markRepoStarred(): Promise<void> {
  await AsyncStorage.setItem(STARRED_KEY, '1');
}

export async function unmarkRepoStarred(): Promise<void> {
  await AsyncStorage.removeItem(STARRED_KEY);
}

/** Returns true when a weekly prompt is due, and records that it was shown. */
export async function shouldPromptForStar(now: number = Date.now()): Promise<boolean> {
  if (await hasStarredRepo()) return false;
  const raw = await AsyncStorage.getItem(LAST_PROMPT_KEY);
  const last = raw ? Number(raw) : 0;
  if (Number.isFinite(last) && now - last < STAR_PROMPT_INTERVAL_MS) return false;
  await AsyncStorage.setItem(LAST_PROMPT_KEY, String(now));
  return true;
}
