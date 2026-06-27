import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useState } from 'react';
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
import { Repertoire } from '@/types';

export default function RepertoiresScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { repertoires, createRepertoire, deleteRepertoire } = useRepertoires();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<'white' | 'black'>('white');

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    createRepertoire(name, newColor);
    setNewName('');
    setNewColor('white');
    setCreating(false);
  };

  const handleDelete = (rep: Repertoire) => {
    Alert.alert(
      'Delete Repertoire',
      `Delete "${rep.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            deleteRepertoire(rep.id);
          },
        },
      ]
    );
  };

  const styles = makeStyles(colors, insets);

  const renderItem = ({ item }: { item: Repertoire }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/repertoire/${item.id}`)}
      onLongPress={() => handleDelete(item)}
      activeOpacity={0.75}
    >
      <View style={[styles.colorBadge, { backgroundColor: item.color === 'white' ? '#f0d9b5' : '#4a3728' }]}>
        <Text style={[styles.colorBadgeText, { color: item.color === 'white' ? '#4a3728' : '#f0d9b5' }]}>
          {item.color === 'white' ? '♔' : '♚'}
        </Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{item.name}</Text>
        <Text style={styles.cardSub}>
          {item.color === 'white' ? 'White' : 'Black'} · {item.lines.length} {item.lines.length === 1 ? 'line' : 'lines'}
        </Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={repertoires}
        keyExtractor={(r) => r.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>♟</Text>
            <Text style={styles.emptyTitle}>No Repertoires Yet</Text>
            <Text style={styles.emptySub}>Tap + to create your first opening repertoire</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setCreating(true);
        }}
        activeOpacity={0.85}
      >
        <Feather name="plus" size={26} color="#fff" />
      </TouchableOpacity>

      <Modal visible={creating} transparent animationType="fade">
        <Pressable style={styles.overlay} onPress={() => setCreating(false)}>
          <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>New Repertoire</Text>

            <TextInput
              style={styles.input}
              placeholder="Repertoire name"
              placeholderTextColor={colors.mutedForeground}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              maxLength={40}
            />

            <Text style={styles.colorLabel}>Play as</Text>
            <View style={styles.colorRow}>
              {(['white', 'black'] as const).map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.colorOpt,
                    { backgroundColor: c === 'white' ? '#f0d9b5' : '#4a3728' },
                    newColor === c && styles.colorOptSelected,
                  ]}
                  onPress={() => setNewColor(c)}
                >
                  <Text style={{ fontSize: 26, color: c === 'white' ? '#4a3728' : '#f0d9b5' }}>
                    {c === 'white' ? '♔' : '♚'}
                  </Text>
                  <Text style={[styles.colorOptText, { color: c === 'white' ? '#4a3728' : '#f0d9b5' }]}>
                    {c === 'white' ? 'White' : 'Black'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCreating(false)}>
                <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.createBtn, { backgroundColor: colors.primary, opacity: newName.trim() ? 1 : 0.5 }]}
                onPress={handleCreate}
                disabled={!newName.trim()}
              >
                <Text style={styles.createText}>Create</Text>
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
    list: { padding: 16, paddingBottom: 90 + bottomPad },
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
      shadowOpacity: 0.07,
      shadowRadius: 4,
      elevation: 2,
    },
    colorBadge: {
      width: 46,
      height: 46,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorBadgeText: { fontSize: 22 },
    cardBody: { flex: 1 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground },
    cardSub: { fontSize: 13, color: colors.mutedForeground, marginTop: 2 },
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
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modal: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      width: '88%',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
      elevation: 16,
    },
    modalTitle: { fontSize: 20, fontWeight: '800', color: colors.foreground, marginBottom: 18 },
    input: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: colors.foreground,
      marginBottom: 18,
      backgroundColor: colors.background,
    },
    colorLabel: { fontSize: 13, fontWeight: '600', color: colors.mutedForeground, marginBottom: 10 },
    colorRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
    colorOpt: {
      flex: 1,
      borderRadius: 12,
      padding: 14,
      alignItems: 'center',
      gap: 6,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    colorOptSelected: { borderColor: colors.primary },
    colorOptText: { fontSize: 13, fontWeight: '700' },
    modalActions: { flexDirection: 'row', gap: 12 },
    cancelBtn: { flex: 1, padding: 14, alignItems: 'center' },
    cancelText: { fontSize: 15, fontWeight: '600' },
    createBtn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
    createText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  });
}
