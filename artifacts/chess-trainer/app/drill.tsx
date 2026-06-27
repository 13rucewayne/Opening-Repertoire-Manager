import { Feather } from '@expo/vector-icons';
import { Chess, Square } from 'chess.js';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChessBoard } from '@/components/ChessBoard';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import { pickRandomPath } from '@/utils/pgn';

type FeedbackState = 'idle' | 'correct' | 'wrong' | 'complete';

function buildChess(moves: string[]): Chess {
  const c = new Chess();
  for (const m of moves) { try { c.move(m); } catch { break; } }
  return c;
}

function getChildSan(root: any, path: string[], targetSan: string): boolean {
  let children = root.children;
  for (const san of path) {
    const node = children.find((c: any) => c.move.san === san);
    if (!node) return false;
    children = node.children;
  }
  return children.some((c: any) => c.move.san === targetSan);
}

export default function DrillScreen() {
  const { repertoireId } = useLocalSearchParams<{ repertoireId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires } = useRepertoires();
  const rep = repertoires.find((r) => r.id === repertoireId);

  const [drillPath, setDrillPath] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState>('idle');
  const [wrongMove, setWrongMove] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [started, setStarted] = useState(false);
  const opponentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: rep ? `${rep.name} — Drill` : 'Drill',
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.primary,
    });
  }, [rep, colors, navigation]);

  const chess = useMemo(() => buildChess(drillPath.slice(0, currentIndex)), [drillPath, currentIndex]);

  const isUserTurn = useMemo(() => {
    if (!rep) return false;
    return rep.color === 'white' ? chess.turn() === 'w' : chess.turn() === 'b';
  }, [chess, rep]);

  const startDrill = useCallback(() => {
    if (!rep || rep.root.children.length === 0) return;
    const path = pickRandomPath(rep.root, rep.color);
    setDrillPath(path);
    setCurrentIndex(0);
    setFeedback('idle');
    setWrongMove(null);
    setCorrect(0);
    setTotal(0);
    setStarted(true);
  }, [rep]);

  const playOpponentMove = useCallback(() => {
    if (!rep || !started) return;
    const expectedSan = drillPath[currentIndex];
    if (!expectedSan) {
      setFeedback('complete');
      return;
    }
    opponentTimerRef.current = setTimeout(() => {
      setCurrentIndex((i) => i + 1);
      setFeedback('idle');
    }, 700);
  }, [rep, drillPath, currentIndex, started]);

  useEffect(() => {
    if (!started || feedback !== 'idle') return;
    if (currentIndex >= drillPath.length) {
      setFeedback('complete');
      return;
    }
    if (!isUserTurn) {
      playOpponentMove();
    }
  }, [started, currentIndex, isUserTurn, drillPath.length, feedback]);

  useEffect(() => {
    return () => { if (opponentTimerRef.current) clearTimeout(opponentTimerRef.current); };
  }, []);

  const handleMove = useCallback(
    (from: Square, to: Square) => {
      if (!rep || !isUserTurn || feedback !== 'idle') return;
      const testChess = buildChess(drillPath.slice(0, currentIndex));
      let result: ReturnType<Chess['move']> | null = null;
      try { result = testChess.move({ from, to, promotion: 'q' }); } catch { return; }
      if (!result) return;

      const san = result.san;
      const expectedSan = drillPath[currentIndex];

      setTotal((t) => t + 1);

      if (san === expectedSan || getChildSan(rep.root, drillPath.slice(0, currentIndex), san)) {
        setCorrect((c) => c + 1);
        setFeedback('correct');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => {
          setCurrentIndex((i) => i + 1);
          setFeedback('idle');
        }, 900);
      } else {
        setWrongMove(san);
        setFeedback('wrong');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setTimeout(() => {
          setFeedback('idle');
          setWrongMove(null);
        }, 2000);
      }
    },
    [rep, isUserTurn, feedback, drillPath, currentIndex]
  );

  const styles = makeStyles(colors, insets);

  if (!rep) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  if (!started || rep.root.children.length === 0) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.bigIcon}>{rep.color === 'white' ? '♔' : '♚'}</Text>
        <Text style={styles.drillTitle}>{rep.name}</Text>
        {rep.root.children.length === 0 ? (
          <>
            <Text style={styles.drillSub}>This repertoire has no moves yet.</Text>
            <TouchableOpacity style={styles.startBtn} onPress={() => router.back()}>
              <Text style={styles.startBtnText}>Build Repertoire First</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.drillSub}>
              The app will play opponent moves automatically.{'\n'}
              You find the right response from your repertoire.
            </Text>
            <TouchableOpacity style={[styles.startBtn, { backgroundColor: colors.primary }]} onPress={startDrill}>
              <Feather name="play" size={18} color="#fff" />
              <Text style={[styles.startBtnText, { color: '#fff' }]}>Start Drill</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  const feedbackColor =
    feedback === 'correct' ? '#40916c' :
    feedback === 'wrong' ? colors.destructive :
    feedback === 'complete' ? colors.primary :
    'transparent';

  const expectedSan = drillPath[currentIndex];

  return (
    <View style={styles.container}>
      {/* Score bar */}
      <View style={styles.scoreBar}>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: '#40916c' }]}>{correct}</Text>
          <Text style={styles.scoreLabel}>Correct</Text>
        </View>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: total - correct > 0 ? colors.destructive : colors.mutedForeground }]}>
            {total - correct}
          </Text>
          <Text style={styles.scoreLabel}>Missed</Text>
        </View>
        <View style={styles.scoreItem}>
          <Text style={[styles.scoreNum, { color: colors.foreground }]}>{drillPath.length}</Text>
          <Text style={styles.scoreLabel}>Moves</Text>
        </View>
      </View>

      <View style={styles.boardWrap}>
        <ChessBoard
          chess={chess}
          flipped={rep.color === 'black'}
          lastMove={currentIndex > 0 ? (() => {
            const c = buildChess(drillPath.slice(0, currentIndex - 1));
            const prev = drillPath[currentIndex - 1];
            if (!prev) return null;
            try {
              const m = c.move(prev);
              return m ? { from: m.from, to: m.to } : null;
            } catch { return null; }
          })() : null}
          onMove={handleMove}
          disabled={!isUserTurn || feedback !== 'idle' || feedback === 'complete' as FeedbackState}
        />
      </View>

      {/* Feedback banner */}
      <View style={[styles.feedbackBanner, { backgroundColor: feedbackColor, opacity: feedback === 'idle' ? 0 : 1 }]}>
        {feedback === 'correct' && (
          <Text style={styles.feedbackText}>✓ Correct!</Text>
        )}
        {feedback === 'wrong' && (
          <Text style={styles.feedbackText}>
            ✗ {wrongMove} — play {expectedSan}
          </Text>
        )}
        {feedback === 'complete' && (
          <Text style={styles.feedbackText}>
            ✓ Line complete! {correct}/{total} correct
          </Text>
        )}
      </View>

      {/* Status */}
      <View style={styles.statusRow}>
        {feedback === 'complete' ? (
          <TouchableOpacity
            style={[styles.restartBtn, { backgroundColor: colors.primary }]}
            onPress={startDrill}
          >
            <Feather name="refresh-cw" size={16} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Drill Again</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.statusText}>
            {!isUserTurn ? 'Opponent is playing…' :
              feedback === 'idle' ? `Your turn (${rep.color === 'white' ? 'White' : 'Black'}) — find the move` :
              ''}
          </Text>
        )}
      </View>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 20 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centered: { alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
    bigIcon: { fontSize: 64, marginBottom: 8 },
    drillTitle: { fontSize: 22, fontWeight: '800', color: colors.foreground, textAlign: 'center' },
    drillSub: { fontSize: 14, color: colors.mutedForeground, textAlign: 'center', lineHeight: 22 },
    startBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 28,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: colors.secondary,
      marginTop: 8,
    },
    startBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
    scoreBar: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
    },
    scoreItem: { alignItems: 'center' },
    scoreNum: { fontSize: 22, fontWeight: '800' },
    scoreLabel: { fontSize: 11, color: colors.mutedForeground, fontWeight: '600', marginTop: 1 },
    boardWrap: { alignItems: 'center', paddingTop: 12 },
    feedbackBanner: {
      marginHorizontal: 16,
      marginTop: 10,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    feedbackText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    statusRow: {
      alignItems: 'center',
      paddingTop: 12,
      paddingHorizontal: 16,
      paddingBottom: bottomPad + 8,
    },
    statusText: { fontSize: 14, color: colors.mutedForeground, textAlign: 'center', fontStyle: 'italic' },
    restartBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 28,
      paddingVertical: 14,
      borderRadius: 14,
    },
  });
}
