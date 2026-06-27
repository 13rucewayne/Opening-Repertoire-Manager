import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useLayoutEffect } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import { countRepertoireMoves } from '@/utils/pgn';
import { shareRepertoirePGN } from '@/utils/storage';

export default function RepertoireScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires, deleteRepertoire } = useRepertoires();

  const rep = repertoires.find((r) => r.id === id);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: rep?.name ?? 'Repertoire',
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.primary,
      headerRight: () =>
        rep ? (
          <TouchableOpacity
            onPress={() => shareRepertoirePGN(rep).catch(() => {})}
            style={{ marginRight: 4 }}
          >
            <Feather name="share-2" size={20} color={colors.primary} />
          </TouchableOpacity>
        ) : null,
    });
  }, [rep, colors, navigation]);

  if (!rep) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const moveCount = countRepertoireMoves(rep);
  const styles = makeStyles(colors, insets);

  const handleDelete = () => {
    Alert.alert(
      'Delete Repertoire',
      `Permanently delete "${rep.name}" and all its moves?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            deleteRepertoire(rep.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header card */}
      <View style={styles.headerCard}>
        <View style={[styles.badge, { backgroundColor: rep.color === 'white' ? '#f0d9b5' : '#4a3728' }]}>
          <Text style={{ fontSize: 36, color: rep.color === 'white' ? '#4a3728' : '#f0d9b5' }}>
            {rep.color === 'white' ? '♔' : '♚'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.repName}>{rep.name}</Text>
          <Text style={styles.repSub}>
            Playing as {rep.color === 'white' ? 'White' : 'Black'} · {moveCount} {moveCount === 1 ? 'move' : 'moves'} stored
          </Text>
        </View>
      </View>

      {/* Action buttons */}
      <View style={styles.actionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: colors.primary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push({ pathname: '/board', params: { repertoireId: rep.id } });
          }}
          activeOpacity={0.8}
        >
          <Feather name="edit-3" size={28} color="#fff" />
          <Text style={styles.actionCardTitle}>Build</Text>
          <Text style={styles.actionCardSub}>Add & edit moves on the board</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: moveCount > 0 ? '#40916c' : colors.muted }]}
          onPress={() => {
            if (moveCount === 0) {
              Alert.alert('No Moves Yet', 'Add some moves in Build mode first.');
              return;
            }
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push({ pathname: '/drill', params: { repertoireId: rep.id } });
          }}
          activeOpacity={0.8}
        >
          <Feather name="zap" size={28} color={moveCount > 0 ? '#fff' : colors.mutedForeground} />
          <Text style={[styles.actionCardTitle, { color: moveCount > 0 ? '#fff' : colors.mutedForeground }]}>Drill</Text>
          <Text style={[styles.actionCardSub, { color: moveCount > 0 ? 'rgba(255,255,255,0.8)' : colors.mutedForeground }]}>
            {moveCount > 0 ? 'Quiz yourself on your lines' : 'Build moves first'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Export button */}
      <TouchableOpacity
        style={styles.exportBtn}
        onPress={() => shareRepertoirePGN(rep).catch(() => {})}
      >
        <Feather name="share-2" size={17} color={colors.primary} />
        <Text style={styles.exportBtnText}>Export PGN</Text>
      </TouchableOpacity>

      {/* Delete */}
      <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
        <Feather name="trash-2" size={15} color={colors.destructive} />
        <Text style={[styles.deleteBtnText, { color: colors.destructive }]}>Delete Repertoire</Text>
      </TouchableOpacity>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 20 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: 16, paddingBottom: bottomPad + 16 },
    headerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 20,
      marginBottom: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 3,
    },
    badge: { width: 64, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    repName: { fontSize: 20, fontWeight: '800', color: colors.foreground },
    repSub: { fontSize: 13, color: colors.mutedForeground, marginTop: 4 },
    actionsGrid: { flexDirection: 'row', gap: 12, marginBottom: 14 },
    actionCard: {
      flex: 1,
      borderRadius: 16,
      padding: 20,
      alignItems: 'flex-start',
      gap: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 4,
    },
    actionCardTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginTop: 4 },
    actionCardSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', lineHeight: 17 },
    exportBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginBottom: 12,
    },
    exportBtnText: { fontSize: 15, fontWeight: '600', color: colors.primary },
    deleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 14,
    },
    deleteBtnText: { fontSize: 14, fontWeight: '600' },
  });
}
