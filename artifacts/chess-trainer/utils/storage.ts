import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Repertoire } from '@/types';
import { generateRepertoirePGN, getSafeFilename } from './pgn';

const BACKUP_REMINDER_KEY = '@chess_backup_reminder_date';

export async function shareRepertoirePGN(repertoire: Repertoire): Promise<void> {
  const pgn = generateRepertoirePGN(repertoire);
  if (!pgn) return;
  const filename = getSafeFilename(repertoire.name);
  const tmpPath = (FileSystem.cacheDirectory ?? '') + filename;
  await FileSystem.writeAsStringAsync(tmpPath, pgn);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(tmpPath, {
      mimeType: 'text/plain',
      dialogTitle: `Export ${repertoire.name}`,
      UTI: 'public.text',
    });
  }
}

export async function shareAllPGNFiles(repertoires: Repertoire[]): Promise<void> {
  const all = repertoires
    .map((r) => generateRepertoirePGN(r))
    .filter(Boolean)
    .join('\n\n');
  if (!all) return;
  const tmpPath = (FileSystem.cacheDirectory ?? '') + 'all_repertoires.pgn';
  await FileSystem.writeAsStringAsync(tmpPath, all);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(tmpPath, {
      mimeType: 'text/plain',
      dialogTitle: 'Export All Repertoires',
      UTI: 'public.text',
    });
  }
}

export async function getLastBackupReminderDate(): Promise<Date | null> {
  const stored = await AsyncStorage.getItem(BACKUP_REMINDER_KEY);
  return stored ? new Date(stored) : null;
}

export async function markBackupReminderShown(): Promise<void> {
  await AsyncStorage.setItem(BACKUP_REMINDER_KEY, new Date().toISOString());
}
