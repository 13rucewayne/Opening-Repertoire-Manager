import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import { shareRepertoirePGN } from '@/utils/storage';
import { RepertoireLine } from '@/types';

export default function RepertoireScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires, deleteLine } = useRepertoires();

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
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <Text style={{ color: colors.mutedForeground }}>Repertoire not found.</Text>
      </View>
    );
  }

  const handleDeleteLine = (line: RepertoireLine) => {
    Alert.alert('Delete Line', `Delete "${line.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          deleteLine(rep.id, line.id);
        },
      },
    ]);
  };

  const handleOpenBoard = (lineId?: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: '/board',
      params: { repertoireId: rep.id, lineId: lineId ?? '' },
    });
  };

  const styles = makeStyles(colors, insets);

  const renderLine = ({ item }: { item: RepertoireLine }) => {
    const moveCount = item.moves.length;
    const preview = item.moves
      .slice(0, 6)
      .map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}.${m.san}` : m.san))
      .join(' ');

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => handleOpenBoard(item.id)}
        onLongPress={() => handleDeleteLine(item)}
        activeOpacity={0.75}
      >
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <Text style={styles.cardMoves} numberOfLines={1}>
            {preview || 'No moves yet'}
            {moveCount > 6 ? '…' : ''}
          </Text>
          <Text style={styles.cardSub}>{moveCount} {moveCount === 1 ? 'move' : 'moves'}</Text>
        </View>
        <Feather name="edit-2" size={17} color={colors.mutedForeground} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: rep.color === 'white' ? '#f0d9b5' : '#4a3728' }]}>
          <Text style={{ fontSize: 28, color: rep.color === 'white' ? '#4a3728' : '#f0d9b5' }}>
            {rep.color === 'white' ? '♔' : '♚'}
          </Text>
        </View>
        <View>
          <Text style={styles.headerTitle}>{rep.name}</Text>
          <Text style={styles.headerSub}>Playing as {rep.color === 'white' ? 'White' : 'Black'}</Text>
        </View>
      </View>

      <FlatList
        data={rep.lines}
        keyExtractor={(l) => l.id}
        renderItem={renderLine}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>♜</Text>
            <Text style={styles.emptyTitle}>No Lines Yet</Text>
            <Text style={styles.emptySub}>Tap + to add your first opening line</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={() => handleOpenBoard()} activeOpacity={0.85}>
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    badge: {
      width: 52,
      height: 52,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: { fontSize: 17, fontWeight: '800', color: colors.foreground },
    headerSub: { fontSize: 13, color: colors.mutedForeground, marginTop: 2 },
    list: { padding: 16, paddingBottom: 100 + bottomPad },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
      marginBottom: 10,
      gap: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    cardBody: { flex: 1 },
    cardTitle: { fontSize: 15, fontWeight: '700', color: colors.foreground },
    cardMoves: { fontSize: 12, color: colors.primary, marginTop: 3, fontFamily: 'monospace' },
    cardSub: { fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    empty: { flex: 1, alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyIcon: { fontSize: 52, color: colors.mutedForeground },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.foreground },
    emptySub: { fontSize: 14, color: colors.mutedForeground, textAlign: 'center', paddingHorizontal: 40 },
    fab: {
      position: 'absolute',
      bottom: 24 + bottomPad,
      right: 20,
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 8,
    },
  });
}
