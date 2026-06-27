import { Feather } from '@expo/vector-icons';
import { Chess, Square } from 'chess.js';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChessBoard } from '@/components/ChessBoard';
import { useRepertoires } from '@/contexts/RepertoireContext';
import { useColors } from '@/hooks/useColors';
import {
  enumerateAllPaths,
  getCommentAtPath,
  shufflePaths,
} from '@/utils/pgn';

type FeedbackState = 'idle' | 'wrong' | 'complete' | 'comment';

function buildChess(moves: string[]): Chess {
  const c = new Chess();
  for (const m of moves) {
    try { c.move(m); } catch { break; }
  }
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

function getLastMove(drillPath: string[], currentIndex: number) {
  if (currentIndex === 0) return null;
  const prev = drillPath[currentIndex - 1];
  if (!prev) return null;
  const c = buildChess(drillPath.slice(0, currentIndex - 1));
  try {
    const m = c.move(prev);
    return m ? { from: m.from, to: m.to } : null;
  } catch { return null; }
}

export default function DrillScreen() {
  const { repertoireId } = useLocalSearchParams<{ repertoireId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires } = useRepertoires();
  const rep = repertoires.find((r) => r.id === repertoireId);

  // Deck state — shuffled list of all paths, cycling without repeats
  const [deck, setDeck] = useState<string[][]>([]);
  const [deckIndex, setDeckIndex] = useState(0);

  // Current drill path state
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

  const chess = useMemo(
    () => buildChess(drillPath.slice(0, currentIndex)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drillPath.join(','), currentIndex]
  );

  const isUserTurn = useMemo(() => {
    if (!rep) return false;
    return rep.color === 'white' ? chess.turn() === 'w' : chess.turn() === 'b';
  }, [chess, rep]);

  // Comment for the CURRENT position (after all moves up to currentIndex)
  const currentComment = useMemo(() => {
    if (!rep) return undefined;
    return getCommentAtPath(rep.root, drillPath.slice(0, currentIndex));
  }, [rep, drillPath, currentIndex]);

  const loadPath = useCallback((path: string[]) => {
    setDrillPath(path);
    setCurrentIndex(0);
    setFeedback('idle');
    setWrongMove(null);
  }, []);

  const startDrill = useCallback(() => {
    if (!rep || rep.root.children.length === 0) return;
    const allPaths = enumerateAllPaths(rep.root);
    if (allPaths.length === 0) return;
    const shuffled = shufflePaths(allPaths);
    setDeck(shuffled);
    setDeckIndex(0);
    setCorrect(0);
    setTotal(0);
    setStarted(true);
    loadPath(shuffled[0]);
  }, [rep, loadPath]);

  const nextLine = useCallback(() => {
    if (!rep) return;
    const nextIdx = deckIndex + 1;
    if (nextIdx >= deck.length) {
      // Exhausted — reshuffle all paths
      const allPaths = enumerateAllPaths(rep.root);
      const shuffled = shufflePaths(allPaths);
      setDeck(shuffled);
      setDeckIndex(0);
      loadPath(shuffled[0]);
    } else {
      setDeckIndex(nextIdx);
      loadPath(deck[nextIdx]);
    }
  }, [rep, deck, deckIndex, loadPath]);

  // After any advance: check completion then comment, else idle
  const advanceTo = useCallback((nextIdx: number, path: string[]) => {
    setCurrentIndex(nextIdx);
    if (nextIdx >= path.length) {
      setFeedback('complete');
      return;
    }
    const comment = getCommentAtPath(rep!.root, path.slice(0, nextIdx));
    setFeedback(comment ? 'comment' : 'idle');
  }, [rep]);

  const dismissComment = useCallback(() => {
    setFeedback('idle');
  }, []);

  // Auto-play opponent moves
  const playOpponentMove = useCallback(() => {
    if (!rep || !started) return;
    const expectedSan = drillPath[currentIndex];
    if (!expectedSan) {
      setFeedback('complete');
      return;
    }
    opponentTimerRef.current = setTimeout(() => {
      advanceTo(currentIndex + 1, drillPath);
    }, 600);
  }, [rep, drillPath, currentIndex, started, advanceTo]);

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
    return () => {
      if (opponentTimerRef.current) clearTimeout(opponentTimerRef.current);
    };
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
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        advanceTo(currentIndex + 1, drillPath);
      } else {
        setWrongMove(san);
        setFeedback('wrong');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setTimeout(() => {
          setFeedback('idle');
          setWrongMove(null);
        }, 2200);
      }
    },
    [rep, isUserTurn, feedback, drillPath, currentIndex, advanceTo]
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
              The app plays opponent moves automatically.{'\n'}
              Find your move from your repertoire.{'\n'}
              All paths are shuffled — no repeats until the cycle is done.
            </Text>
            <TouchableOpacity
              style={[styles.startBtn, { backgroundColor: colors.primary }]}
              onPress={startDrill}
            >
              <Feather name="play" size={18} color="#fff" />
              <Text style={[styles.startBtnText, { color: '#fff' }]}>Start Drill</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  const expectedSan = drillPath[currentIndex];
  const deckTotal = deck.length;
  const lineNum = deckIndex + 1;
  const lastMove = getLastMove(drillPath, currentIndex);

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
        <View style={[styles.scoreItem, styles.deckPill]}>
          <Feather name="layers" size={12} color={colors.primary} />
          <Text style={[styles.deckText, { color: colors.primary }]}>
            {lineNum} / {deckTotal}
          </Text>
        </View>
      </View>

      {/* Board — never shrinks */}
      <View style={styles.boardWrap}>
        <ChessBoard
          chess={chess}
          flipped={rep.color === 'black'}
          lastMove={lastMove}
          onMove={handleMove}
          disabled={!isUserTurn || feedback !== 'idle'}
        />
      </View>

      {/* Scrollable area below board: feedback + comment + status */}
      <ScrollView
        style={styles.infoScroll}
        contentContainerStyle={styles.infoContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Wrong move feedback */}
        {feedback === 'wrong' && (
          <View style={[styles.feedbackBanner, { backgroundColor: colors.destructive }]}>
            <Feather name="x-circle" size={16} color="#fff" />
            <Text style={styles.feedbackText}>
              {wrongMove} — play <Text style={{ fontWeight: '900' }}>{expectedSan}</Text>
            </Text>
          </View>
        )}

        {/* Line complete */}
        {feedback === 'complete' && (
          <View style={[styles.feedbackBanner, { backgroundColor: colors.primary }]}>
            <Feather name="check-circle" size={16} color="#fff" />
            <Text style={styles.feedbackText}>
              Line complete!{' '}
              {lineNum < deckTotal
                ? `${deckTotal - lineNum} line${deckTotal - lineNum !== 1 ? 's' : ''} left in cycle`
                : 'Cycle done — reshuffling'}
            </Text>
          </View>
        )}

        {/* Status when idle */}
        {feedback === 'idle' && (
          <Text style={styles.statusText}>
            {!isUserTurn
              ? 'Opponent is playing…'
              : 'Your turn — find the move'}
          </Text>
        )}

        {/* Position comment — with dismiss button when paused, plain when not */}
        {currentComment ? (
          <View style={styles.commentCard}>
            <View style={styles.commentHeader}>
              <Feather name="message-square" size={13} color={colors.primary} />
              <Text style={[styles.commentLabel, { flex: 1 }]}>Note</Text>
              {feedback === 'comment' && (
                <TouchableOpacity
                  style={styles.commentContinueBtn}
                  onPress={dismissComment}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.commentContinueLabel}>Continue</Text>
                  <Feather name="arrow-right-circle" size={22} color={colors.primary} />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.commentBody}>{currentComment}</Text>
          </View>
        ) : null}

        {/* Next line / Restart cycle button */}
        {feedback === 'complete' && (
          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: colors.primary }]}
            onPress={nextLine}
          >
            <Feather
              name={lineNum < deckTotal ? 'arrow-right' : 'refresh-cw'}
              size={16}
              color="#fff"
            />
            <Text style={styles.nextBtnText}>
              {lineNum < deckTotal ? 'Next Line' : 'Restart Cycle'}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(
  colors: ReturnType<typeof useColors>,
  insets: ReturnType<typeof useSafeAreaInsets>
) {
  const bottomPad = Platform.OS === 'web' ? 20 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      paddingHorizontal: 32,
    },
    bigIcon: { fontSize: 64, marginBottom: 8 },
    drillTitle: { fontSize: 22, fontWeight: '800', color: colors.foreground, textAlign: 'center' },
    drillSub: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: 'center',
      lineHeight: 22,
    },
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
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
    },
    scoreItem: { alignItems: 'center' },
    scoreNum: { fontSize: 22, fontWeight: '800' },
    scoreLabel: { fontSize: 11, color: colors.mutedForeground, fontWeight: '600', marginTop: 1 },
    deckPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.secondary,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 20,
    },
    deckText: { fontSize: 13, fontWeight: '700' },

    boardWrap: { alignItems: 'center', paddingTop: 10 },

    infoScroll: { flex: 1 },
    infoContent: {
      padding: 14,
      paddingBottom: bottomPad + 12,
      gap: 10,
    },

    feedbackBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    feedbackText: { color: '#fff', fontWeight: '700', fontSize: 14, flex: 1 },

    statusText: {
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: 'center',
      fontStyle: 'italic',
      paddingVertical: 4,
    },

    commentCard: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
    },
    commentHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: 6,
    },
    commentLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    commentBody: {
      fontSize: 14,
      color: colors.foreground,
      lineHeight: 20,
    },
    commentContinueBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    commentContinueLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },

    nextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 14,
      marginTop: 4,
    },
    nextBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  });
}
