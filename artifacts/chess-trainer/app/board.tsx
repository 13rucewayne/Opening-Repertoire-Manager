import { Feather } from '@expo/vector-icons';
import { Chess, Square } from 'chess.js';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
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
import { MoveNode } from '@/types';

function buildChess(path: string[]): Chess {
  const c = new Chess();
  for (const san of path) {
    try { c.move(san); } catch { break; }
  }
  return c;
}

export default function BoardScreen() {
  const { repertoireId } = useLocalSearchParams<{ repertoireId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { repertoires, addMoveAt, removeBranchAt, setCommentAt, getChildrenAt } =
    useRepertoires();

  const rep = repertoires.find((r) => r.id === repertoireId);

  const [path, setPath] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [commentModal, setCommentModal] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [branchModal, setBranchModal] = useState(false);
  const [branchChoices, setBranchChoices] = useState<MoveNode[]>([]);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  } | null>(null);
  const moveListRef = useRef<ScrollView>(null);

  const chess = useMemo(() => buildChess(path), [path.join(',')]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: rep ? `${rep.name} — Build` : 'Board',
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.primary,
    });
  }, [rep, colors, navigation]);

  const currentComment = useMemo(() => {
    if (!rep) return undefined;
    if (path.length === 0) return rep.root.comment;
    let children = rep.root.children;
    for (const san of path) {
      const node = children.find((c) => c.move.san === san);
      if (!node) return undefined;
      if (san === path[path.length - 1]) return node.comment;
      children = node.children;
    }
    return undefined;
  }, [rep, path]);

  const childrenAtCurrent = useMemo(
    () => (rep ? getChildrenAt(rep.id, path) : []),
    [rep, path, getChildrenAt]
  );

  const isUserTurn = useMemo(() => {
    if (!rep) return true;
    return rep.color === 'white' ? chess.turn() === 'w' : chess.turn() === 'b';
  }, [chess, rep]);

  const navigateTo = useCallback(
    (newPath: string[]) => {
      setPath(newPath);
      if (newPath.length > 0) {
        const c = buildChess(newPath.slice(0, -1));
        const allChildren = getChildrenAt(rep!.id, newPath.slice(0, -1));
        const node = allChildren.find((ch) => ch.move.san === newPath[newPath.length - 1]);
        if (node) setLastMove({ from: node.move.from, to: node.move.to });
      } else {
        setLastMove(null);
      }
    },
    [rep, getChildrenAt]
  );

  const goBack = () => {
    if (path.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateTo(path.slice(0, -1));
  };

  const goForward = () => {
    const kids = getChildrenAt(rep!.id, path);
    if (kids.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (kids.length === 1) {
      navigateTo([...path, kids[0].move.san]);
    } else {
      setBranchChoices(kids);
      setBranchModal(true);
    }
  };

  const goStart = () => { setPath([]); setLastMove(null); };
  const goEnd = () => {
    let p = [...path];
    let kids = getChildrenAt(rep!.id, p);
    while (kids.length > 0) {
      p = [...p, kids[0].move.san];
      kids = getChildrenAt(rep!.id, p);
    }
    navigateTo(p);
  };

  const handleMove = useCallback(
    (from: Square, to: Square) => {
      const testChess = buildChess(path);
      let result: ReturnType<Chess['move']> | null = null;
      try {
        result = testChess.move({ from, to, promotion: 'q' });
      } catch {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
      if (!result) return;

      const san = result.san;
      const existingChild = childrenAtCurrent.find((c) => c.move.san === san);

      if (existingChild) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigateTo([...path, san]);
        return;
      }

      if (childrenAtCurrent.length > 0 && isUserTurn) {
        const existingSan = childrenAtCurrent.map((c) => c.move.san).join(', ');
        setConfirmModal({
          title: 'Replace Your Move?',
          message: `Your repertoire move here is ${existingSan}. Replace it with ${san}? This will delete the existing continuation.`,
          confirmText: 'Replace',
          onConfirm: () => {
            for (const child of childrenAtCurrent) {
              removeBranchAt(rep!.id, [...path, child.move.san]);
            }
            addMoveAt(rep!.id, path, { san, from, to });
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            navigateTo([...path, san]);
          },
        });
        return;
      }

      addMoveAt(rep!.id, path, { san, from, to });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      navigateTo([...path, san]);
    },
    [path, chess, childrenAtCurrent, isUserTurn, rep, addMoveAt, removeBranchAt, navigateTo]
  );

  const handleSaveComment = () => {
    setCommentAt(rep!.id, path, commentDraft.trim());
    setCommentModal(false);
  };

  const handleDeleteBranch = () => {
    if (path.length === 0) {
      setConfirmModal({
        title: 'Clear All?',
        message: 'This will delete the entire repertoire tree. Are you sure?',
        confirmText: 'Clear All',
        onConfirm: () => {
          for (const child of childrenAtCurrent) {
            removeBranchAt(rep!.id, [child.move.san]);
          }
          setPath([]);
          setLastMove(null);
        },
      });
    } else {
      const moveName = path[path.length - 1];
      setConfirmModal({
        title: 'Delete Branch?',
        message: `Delete "${moveName}" and all moves that follow it?`,
        confirmText: 'Delete',
        onConfirm: () => {
          removeBranchAt(rep!.id, path);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setPath(path.slice(0, -1));
          setLastMove(null);
        },
      });
    }
  };

  if (!rep) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  const styles = makeStyles(colors, insets);
  const atStart = path.length === 0;
  const noChildren = childrenAtCurrent.length === 0;

  return (
    <View style={styles.container}>
      <View style={styles.boardWrap}>
        <ChessBoard
          chess={chess}
          flipped={rep.color === 'black'}
          lastMove={lastMove}
          onMove={handleMove}
          disabled={false}
        />
      </View>

      {/* Comment strip */}
      <TouchableOpacity
        style={styles.commentStrip}
        onPress={() => {
          setCommentDraft(currentComment ?? '');
          setCommentModal(true);
        }}
        activeOpacity={0.7}
      >
        <Feather name="message-square" size={14} color={currentComment ? colors.primary : colors.mutedForeground} />
        <Text style={[styles.commentText, !currentComment && styles.commentPlaceholder]} numberOfLines={2}>
          {currentComment || 'Add a note for this position…'}
        </Text>
        <Feather name="edit-2" size={13} color={colors.mutedForeground} />
      </TouchableOpacity>

      {/* Move breadcrumb path */}
      <ScrollView
        ref={moveListRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pathScroll}
        contentContainerStyle={styles.pathContent}
        onContentSizeChange={() => moveListRef.current?.scrollToEnd({ animated: true })}
      >
        <TouchableOpacity onPress={goStart}>
          <Text style={[styles.pathMove, path.length === 0 && styles.pathMoveCurrent]}>Start</Text>
        </TouchableOpacity>
        {path.map((san, i) => (
          <TouchableOpacity key={i} onPress={() => navigateTo(path.slice(0, i + 1))}>
            <Text style={[styles.pathMove, i === path.length - 1 && styles.pathMoveCurrent]}>
              {i % 2 === 0 ? `${Math.floor(i / 2) + 1}.${san}` : san}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Navigation */}
      <View style={styles.navRow}>
        <TouchableOpacity style={styles.navBtn} onPress={goStart} disabled={atStart}>
          <Feather name="skip-back" size={20} color={atStart ? colors.mutedForeground : colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={goBack} disabled={atStart}>
          <Feather name="chevron-left" size={22} color={atStart ? colors.mutedForeground : colors.primary} />
        </TouchableOpacity>
        <View style={styles.navCenter}>
          <Text style={styles.turnText}>
            {isUserTurn ? `Your turn (${rep.color === 'white' ? 'White' : 'Black'})` : 'Opponent to move'}
          </Text>
          {!isUserTurn && childrenAtCurrent.length === 0 && (
            <Text style={styles.hintText}>Tap a piece to add an opponent response</Text>
          )}
          {childrenAtCurrent.length > 1 && (
            <Text style={styles.hintText}>{childrenAtCurrent.length} variations</Text>
          )}
        </View>
        <TouchableOpacity style={styles.navBtn} onPress={goForward} disabled={noChildren}>
          <Feather name="chevron-right" size={22} color={noChildren ? colors.mutedForeground : colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={goEnd} disabled={noChildren}>
          <Feather name="skip-forward" size={20} color={noChildren ? colors.mutedForeground : colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Branch picker (opponent variations) */}
      {!isUserTurn && childrenAtCurrent.length > 1 && (
        <View style={styles.branchRow}>
          <Text style={styles.branchLabel}>Responses:</Text>
          {childrenAtCurrent.map((ch) => (
            <TouchableOpacity
              key={ch.id}
              style={styles.branchChip}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigateTo([...path, ch.move.san]);
              }}
            >
              <Text style={styles.branchChipText}>{ch.move.san}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Delete button */}
      {!atStart && (
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteBranch}>
          <Feather name="trash-2" size={16} color={colors.destructive} />
          <Text style={[styles.deleteBtnText, { color: colors.destructive }]}>
            Delete branch from here
          </Text>
        </TouchableOpacity>
      )}

      {/* Comment modal */}
      <Modal visible={commentModal} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setCommentModal(false)}>
          <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>
              {path.length === 0 ? 'Opening Note' : `Note after ${path[path.length - 1]}`}
            </Text>
            <TextInput
              style={styles.commentInput}
              placeholder="Type your note or annotation…"
              placeholderTextColor={colors.mutedForeground}
              value={commentDraft}
              onChangeText={setCommentDraft}
              multiline
              autoFocus
              maxLength={300}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setCommentModal(false)} style={styles.modalCancel}>
                <Text style={{ color: colors.mutedForeground, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, { backgroundColor: colors.primary }]}
                onPress={handleSaveComment}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Branch choice modal */}
      <Modal visible={branchModal} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setBranchModal(false)}>
          <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Choose Variation</Text>
            {branchChoices.map((ch) => (
              <TouchableOpacity
                key={ch.id}
                style={styles.branchChoice}
                onPress={() => {
                  setBranchModal(false);
                  navigateTo([...path, ch.move.san]);
                }}
              >
                <Text style={styles.branchChoiceSan}>{ch.move.san}</Text>
                {ch.comment && <Text style={styles.branchChoiceComment}>{ch.comment}</Text>}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Confirm modal — replaces Alert.alert (works on web + native) */}
      <Modal visible={!!confirmModal} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setConfirmModal(null)}>
          <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>{confirmModal?.title}</Text>
            <Text style={styles.confirmMessage}>{confirmModal?.message}</Text>
            <View style={styles.modalBtns}>
              <TouchableOpacity
                onPress={() => setConfirmModal(null)}
                style={styles.modalCancel}
              >
                <Text style={{ color: colors.mutedForeground, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, { backgroundColor: colors.destructive }]}
                onPress={() => {
                  confirmModal?.onConfirm();
                  setConfirmModal(null);
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{confirmModal?.confirmText}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) {
  const bottomPad = Platform.OS === 'web' ? 20 : insets.bottom;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    boardWrap: { alignItems: 'center', paddingTop: 10 },
    commentStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginTop: 10,
      backgroundColor: colors.card,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 38,
    },
    commentText: { flex: 1, fontSize: 13, color: colors.foreground, lineHeight: 18 },
    commentPlaceholder: { color: colors.mutedForeground, fontStyle: 'italic' },
    pathScroll: { maxHeight: 40, marginTop: 8 },
    pathContent: { paddingHorizontal: 16, gap: 4, alignItems: 'center' },
    pathMove: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.mutedForeground,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 6,
    },
    pathMoveCurrent: { backgroundColor: colors.primary, color: '#fff' },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingTop: 8,
    },
    navBtn: { padding: 10 },
    navCenter: { flex: 1, alignItems: 'center' },
    turnText: { fontSize: 13, fontWeight: '700', color: colors.foreground },
    hintText: { fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
    branchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 6,
    },
    branchLabel: { fontSize: 12, color: colors.mutedForeground, fontWeight: '600' },
    branchChip: {
      backgroundColor: colors.secondary,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
    },
    branchChipText: { fontSize: 13, fontWeight: '700', color: colors.primary },
    deleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: bottomPad + 4,
    },
    deleteBtnText: { fontSize: 13, fontWeight: '600' },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center' },
    modal: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      width: '88%',
      elevation: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
    },
    modalTitle: { fontSize: 17, fontWeight: '800', color: colors.foreground, marginBottom: 8 },
    confirmMessage: { fontSize: 14, color: colors.mutedForeground, lineHeight: 20, marginBottom: 18 },
    commentInput: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 12,
      fontSize: 14,
      color: colors.foreground,
      backgroundColor: colors.background,
      minHeight: 80,
      textAlignVertical: 'top',
      marginBottom: 16,
    },
    modalBtns: { flexDirection: 'row', gap: 12 },
    modalCancel: { flex: 1, padding: 13, alignItems: 'center' },
    modalSave: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center' },
    branchChoice: {
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    branchChoiceSan: { fontSize: 17, fontWeight: '700', color: colors.foreground },
    branchChoiceComment: { fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
  });
}
