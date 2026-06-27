import { Feather } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import { shareAllPGNFiles, shareRepertoirePGN } from '@/utils/storage';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { repertoires, folderUri, setFolderUri } = useRepertoires();
  const [sharing, setSharing] = useState(false);

  const handleChooseFolder = async () => {
    if (Platform.OS !== 'android') {
      Alert.alert('Android Only', 'Folder selection is only available on Android. Use Share to export files.');
      return;
    }
    try {
      const result = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (result.granted) {
        setFolderUri(result.directoryUri);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Folder Set', 'PGN files will automatically be saved to this folder whenever you make changes.');
      }
    } catch (e) {
      Alert.alert('Error', 'Could not access folder. Please try again.');
    }
  };

  const handleClearFolder = () => {
    Alert.alert('Remove Folder', 'Stop auto-saving to the chosen folder?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setFolderUri(null) },
    ]);
  };

  const handleShareAll = async () => {
    if (repertoires.length === 0) {
      Alert.alert('No Repertoires', 'Create a repertoire first before exporting.');
      return;
    }
    setSharing(true);
    try {
      await shareAllPGNFiles(repertoires);
    } catch (e) {
      Alert.alert('Export Failed', 'Could not share PGN files.');
    }
    setSharing(false);
  };

  const handleShareOne = async (id: string) => {
    const rep = repertoires.find((r) => r.id === id);
    if (!rep) return;
    try {
      await shareRepertoirePGN(rep);
    } catch {
      Alert.alert('Export Failed', 'Could not share PGN file.');
    }
  };

  const styles = makeStyles(colors, insets);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionHeader}>PGN EXPORT FOLDER</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Feather name="folder" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Auto-save Folder</Text>
            <Text style={styles.rowSub} numberOfLines={2}>
              {folderUri
                ? 'Folder set — PGN files save here automatically'
                : 'No folder chosen — PGNs save to app internal storage'}
            </Text>
          </View>
        </View>
        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={handleChooseFolder}>
            <Feather name="folder-plus" size={15} color="#fff" />
            <Text style={styles.btnTextWhite}>{folderUri ? 'Change Folder' : 'Choose Folder'}</Text>
          </TouchableOpacity>
          {folderUri && (
            <TouchableOpacity style={[styles.btn, { backgroundColor: colors.muted }]} onPress={handleClearFolder}>
              <Text style={[styles.btnText, { color: colors.destructive }]}>Remove</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={styles.sectionHeader}>SHARE / EXPORT</Text>
      <View style={styles.card}>
        <TouchableOpacity style={styles.actionRow} onPress={handleShareAll} disabled={sharing}>
          <Feather name="share-2" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Export All Repertoires</Text>
            <Text style={styles.rowSub}>Share a combined PGN file with all your lines</Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {repertoires.length > 0 && (
        <>
          <Text style={styles.sectionHeader}>INDIVIDUAL EXPORTS</Text>
          <View style={styles.card}>
            {repertoires.map((rep, i) => (
              <TouchableOpacity
                key={rep.id}
                style={[styles.actionRow, i < repertoires.length - 1 && styles.borderBottom]}
                onPress={() => handleShareOne(rep.id)}
              >
                <Text style={{ fontSize: 22, width: 28 }}>{rep.color === 'white' ? '♔' : '♚'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{rep.name}</Text>
                  <Text style={styles.rowSub}>{rep.lines.length} line{rep.lines.length !== 1 ? 's' : ''}</Text>
                </View>
                <Feather name="share" size={17} color={colors.mutedForeground} />
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.sectionHeader}>BACKUP REMINDER</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Feather name="shield" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Monthly Backup</Text>
            <Text style={styles.rowSub}>
              The app will remind you monthly to export and store your PGN files in a safe location (cloud, email, etc.)
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.note}>
        PGN files are also stored in the app's internal storage. To access them directly, navigate to your device's Files app and look for the app's document folder.
      </Text>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingBottom: 40 + bottomPad },
    sectionHeader: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedForeground,
      letterSpacing: 1,
      marginTop: 24,
      marginBottom: 8,
      marginLeft: 4,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
      gap: 12,
    },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
    borderBottom: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingBottom: 14, marginBottom: 2 },
    rowTitle: { fontSize: 15, fontWeight: '600', color: colors.foreground },
    rowSub: { fontSize: 13, color: colors.mutedForeground, marginTop: 2 },
    btnRow: { flexDirection: 'row', gap: 10 },
    btn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
    },
    btnText: { fontSize: 14, fontWeight: '600' },
    btnTextWhite: { fontSize: 14, fontWeight: '600', color: '#fff' },
    note: {
      fontSize: 12,
      color: colors.mutedForeground,
      marginTop: 20,
      textAlign: 'center',
      paddingHorizontal: 12,
      lineHeight: 18,
    },
  });
}
