import * as SQLite from 'expo-sqlite';
import { SCHEMA_SQL, SCHEMA_VERSION } from './schema';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync('docuchat.db');
      await db.execAsync(SCHEMA_SQL);
      const row = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM schema_meta WHERE key = ?',
        'version'
      );
      const current = Number(row?.value ?? 0);
      if (current < SCHEMA_VERSION) {
        await db.withTransactionAsync(async () => {
          await db.runAsync(
            'INSERT OR REPLACE INTO schema_meta(key, value) VALUES (?, ?)',
            'version',
            String(SCHEMA_VERSION)
          );
        });
      }
      return db;
    })().catch((error) => {
      // Allow a later call to retry instead of caching a rejected promise forever.
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    key
  );
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value
  );
}

export async function runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
  const db = await getDatabase();
  let result!: T;
  await db.withTransactionAsync(async () => {
    result = await fn();
  });
  return result;
}
