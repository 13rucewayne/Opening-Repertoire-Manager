import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Repertoire } from '@/types';
import { generateRepertoirePGN, getSafeFilename } from './pgn';

const FOLDER_URI_KEY = '@chess_pgn_folder_uri';
const BACKUP_REMINDER_KEY = '@chess_backup_reminder_date';
const PGN_DIR = (FileSystem.documentDirectory ?? '') + 'chess_pgn/';

export async function getSavedFolderUri(): Promise<string | null> {
  return AsyncStorage.getItem(FOLDER_URI_KEY);
}

export async function saveFolderUri(uri: string): Promise<void> {
  await AsyncStorage.setItem(FOLDER_URI_KEY, uri);
}

export async function clearFolderUri(): Promise<void> {
  await AsyncStorage.removeItem(FOLDER_URI_KEY);
}

export async function saveRepertoirePGN(
  repertoire: Repertoire,
  folderUri?: string | null
): Promise<void> {
  const pgn = generateRepertoirePGN(repertoire);
  if (!pgn) return;

  const filename = getSafeFilename(repertoire.name);

  await FileSystem.makeDirectoryAsync(PGN_DIR, { intermediates: true });
  await FileSystem.writeAsStringAsync(PGN_DIR + filename, pgn);

  if (folderUri && Platform.OS === 'android') {
    try {
      const dirContents =
        await FileSystem.StorageAccessFramework.readDirectoryAsync(folderUri);
      const existing = dirContents.find((f) => f.includes(filename));
      if (existing) {
        await FileSystem.writeAsStringAsync(existing, pgn, {
          encoding: FileSystem.EncodingType.UTF8,
        });
      } else {
        const fileUri =
          await FileSystem.StorageAccessFramework.createFileAsync(
            folderUri,
            filename,
            'text/plain'
          );
        await FileSystem.writeAsStringAsync(fileUri, pgn, {
          encoding: FileSystem.EncodingType.UTF8,
        });
      }
    } catch (e) {
      console.warn('SAF save failed:', e);
    }
  }
}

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
