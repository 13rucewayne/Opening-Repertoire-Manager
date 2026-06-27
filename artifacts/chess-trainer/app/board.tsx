import { Feather } from '@expo/vector-icons';
import { Chess, Square } from 'chess.js';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChessBoard } from '@/components/ChessBoard';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import { ChessMove } from '@/types';

function replayChess(moves: ChessMove[], upTo: number): Chess {
  const c = new Chess();
  for (let i = 0; i < upTo && i < moves.length; i++) {
    try { c.move(moves[i].san); } catch { break; }
  }
  return c;
}

export default function BoardScreen() {
  const { repertoireId, lineId } = useLocalSearchParams<{ repertoireId: string; lineId?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires, addLine, updateLine } = useRepertoires();

  const rep = repertoires.find((r) => r.id === repertoireId);
  const existingLine = rep?.lines.find((l) => l.id === lineId);

  const [moves, setMoves] = useState<ChessMove[]>(existingLine?.moves ?? []);
  const [cursor, setCursor] = useState<number>(existingLine?.moves.length ?? 0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [lineName, setLineName] = useState(existingLine?.name ?? '');
  const [nameModal, setNameModal] = useState(false);

  const chess = useMemo(() => replayChess(moves, cursor), [moves, cursor]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: existingLine ? 'Edit Line' : 'New Line',
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.primary,
    });
  }, [navigation, existingLine, colors]);

  const handleMove = useCallback(
    (from: Square, to: Square) => {
      const testChess = replayChess(moves, cursor);
      try {
        const result = testChess.move({ from, to, promotion: 'q' });
        if (!result) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const newMove: ChessMove = { san: result.san, from, to };
        const newMoves = [...moves.slice(0, cursor), newMove];
        setMoves(newMoves);
        setCursor(cursor + 1);
        setLastMove({ from, to });
      } catch {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    },
    [moves, cursor]
  );

  const goBack = () => {
    if (cursor === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const prev = moves[cursor - 1];
    setCursor(cursor - 1);
    setLastMove(cursor >= 2 ? { from: moves[cursor - 2].from, to: moves[cursor - 2].to } : null);
  };

  const goForward = () => {
    if (cursor >= moves.length) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = moves[cursor];
    setCursor(cursor + 1);
    setLastMove({ from: next.from, to: next.to });
  };

  const goStart = () => { setCursor(0); setLastMove(null); };
  const goEnd = () => {
    setCursor(moves.length);
    if (moves.length > 0) setLastMove({ from: moves[moves.length - 1].from, to: moves[moves.length - 1].to });
  };

  const handleSave = () => {
    if (moves.length === 0) {
      Alert.alert('No Moves', 'Add at least one move before saving.');
      return;
    }
    if (!lineName.trim()) {
      setNameModal(true);
      return;
    }
    doSave(lineName.trim());
  };

  const doSave = (name: string) => {
    setSaving(true);
    if (existingLine) {
      updateLine(repertoireId, existingLine.id, name, moves);
    } else {
      addLine(repertoireId, name, moves);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const styles = makeStyles(colors, insets);
  const atStart = cursor === 0;
  const atEnd = cursor >= moves.length;
  const flipped = rep?.color === 'black';

  const moveListRef = React.useRef<ScrollView>(null);

  const movePairs: { white: string; black?: string; index: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({ white: moves[i].san, black: moves[i + 1]?.san, index: i });
  }

  return (
    <View style={styles.container}>
      <View style={styles.boardSection}>
        <ChessBoard
          chess={chess}
          flipped={flipped}
          lastMove={lastMove}
          onMove={handleMove}
          disabled={cursor < moves.length}
        />
        <View style={styles.navRow}>
          <TouchableOpacity style={styles.navBtn} onPress={goStart} disabled={atStart}>
            <Feather name="skip-back" size={20} color={atStart ? colors.mutedForeground : colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.navBtn} onPress={goBack} disabled={atStart}>
            <Feather name="chevron-left" size={22} color={atStart ? colors.mutedForeground : colors.primary} />
          </TouchableOpacity>
          <View style={styles.navStatus}>
            <Text style={styles.navStatusText}>
              {cursor === 0 ? 'Start' : `Move ${cursor}`} {cursor < moves.length ? `/ ${moves.length}` : ''}
            </Text>
            {cursor < moves.length && (
              <Text style={styles.navHint}>Navigate only — play at end to add</Text>
            )}
          </View>
          <TouchableOpacity style={styles.navBtn} onPress={goForward} disabled={atEnd}>
            <Feather name="chevron-right" size={22} color={atEnd ? colors.mutedForeground : colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.navBtn} onPress={goEnd} disabled={atEnd}>
            <Feather name="skip-forward" size={20} color={atEnd ? colors.mutedForeground : colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.movesSection}>
        <ScrollView
          ref={moveListRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.movesList}
          onContentSizeChange={() => moveListRef.current?.scrollToEnd({ animated: true })}
        >
          {movePairs.length === 0 ? (
            <Text style={styles.noMoves}>Make moves on the board to build your line</Text>
          ) : (
            movePairs.map((pair) => (
              <View key={pair.index} style={styles.movePair}>
                <Text style={styles.moveNum}>{pair.index / 2 + 1}.</Text>
                <TouchableOpacity onPress={() => { setCursor(pair.index + 1); setLastMove({ from: moves[pair.index].from, to: moves[pair.index].to }); }}>
                  <Text style={[styles.moveSan, cursor === pair.index + 1 && styles.moveActive]}>
                    {pair.white}
                  </Text>
                </TouchableOpacity>
                {pair.black && (
                  <TouchableOpacity onPress={() => { setCursor(pair.index + 2); setLastMove({ from: moves[pair.index + 1].from, to: moves[pair.index + 1].to }); }}>
                    <Text style={[styles.moveSan, cursor === pair.index + 2 && styles.moveActive]}>
                      {pair.black}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.resetBtn}
            onPress={() => Alert.alert('Clear Moves', 'Remove all moves?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: () => { setMoves([]); setCursor(0); setLastMove(null); } },
            ])}
          >
            <Feather name="trash-2" size={18} color={colors.destructive} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            onPress={handleSave}
          >
            <Feather name="save" size={16} color="#fff" />
            <Text style={styles.saveBtnText}>Save Line</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={nameModal} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setNameModal(false)}>
          <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Name this Line</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Ruy Lopez Main Line"
              placeholderTextColor={colors.mutedForeground}
              value={lineName}
              onChangeText={setLineName}
              autoFocus
              maxLength={50}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setNameModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: colors.primary, opacity: lineName.trim() ? 1 : 0.5 }]}
                onPress={() => { if (lineName.trim()) { setNameModal(false); doSave(lineName.trim()); } }}
                disabled={!lineName.trim()}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    boardSection: { alignItems: 'center', paddingTop: 12 },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 10,
      width: '100%',
    },
    navBtn: { padding: 10 },
    navStatus: { flex: 1, alignItems: 'center' },
    navStatusText: { fontSize: 13, fontWeight: '700', color: colors.foreground },
    navHint: { fontSize: 10, color: colors.mutedForeground, marginTop: 2 },
    movesSection: {
      flex: 1,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingBottom: bottomPad,
    },
    movesList: { paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', gap: 6 },
    noMoves: { color: colors.mutedForeground, fontSize: 13, fontStyle: 'italic', paddingHorizontal: 8 },
    movePair: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 8 },
    moveNum: { fontSize: 12, color: colors.mutedForeground, fontWeight: '600' },
    moveSan: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.foreground,
      paddingHorizontal: 6,
      paddingVertical: 4,
      borderRadius: 6,
    },
    moveActive: { backgroundColor: colors.primary, color: '#fff' },
    actionRow: {
      flexDirection: 'row',
      gap: 12,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 8,
      alignItems: 'center',
    },
    resetBtn: {
      padding: 12,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 13,
      borderRadius: 14,
    },
    saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
    modal: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      width: '85%',
      elevation: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: colors.foreground, marginBottom: 16 },
    input: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.foreground,
      backgroundColor: colors.background,
      marginBottom: 20,
    },
    modalBtns: { flexDirection: 'row', gap: 12 },
    cancelBtn: { flex: 1, padding: 13, alignItems: 'center' },
    confirmBtn: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center' },
  });
}
