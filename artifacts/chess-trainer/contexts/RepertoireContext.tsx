import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ChessMove, MoveNode, Repertoire, RepertoireRoot } from '@/types';
import { generateRepertoirePGN, getSafeFilename } from '@/utils/pgn';
import * as FileSystem from 'expo-file-system';

const STORAGE_KEY = '@chess_repertoires_v2';

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getChildrenAt(root: RepertoireRoot, path: string[]): MoveNode[] {
  if (path.length === 0) return root.children;
  let children = root.children;
  for (const san of path) {
    const node = children.find((c) => c.move.san === san);
    if (!node) return [];
    children = node.children;
  }
  return children;
}

function mutateAt(
  root: RepertoireRoot,
  path: string[],
  fn: (children: MoveNode[]) => MoveNode[]
): RepertoireRoot {
  if (path.length === 0) {
    return { ...root, children: fn(root.children) };
  }
  function recurse(children: MoveNode[], remaining: string[]): MoveNode[] {
    const [head, ...tail] = remaining;
    return children.map((c) => {
      if (c.move.san !== head) return c;
      if (tail.length === 0) {
        return { ...c, children: fn(c.children) };
      }
      return { ...c, children: recurse(c.children, tail) };
    });
  }
  return { ...root, children: recurse(root.children, path) };
}

function setCommentAtPath(
  root: RepertoireRoot,
  path: string[],
  comment: string
): RepertoireRoot {
  if (path.length === 0) return { ...root, comment: comment || undefined };
  function recurse(children: MoveNode[], remaining: string[]): MoveNode[] {
    const [head, ...tail] = remaining;
    return children.map((c) => {
      if (c.move.san !== head) return c;
      if (tail.length === 0) {
        return { ...c, comment: comment || undefined };
      }
      return { ...c, children: recurse(c.children, tail) };
    });
  }
  return { ...root, children: recurse(root.children, path) };
}

function removeNodeAtPath(root: RepertoireRoot, path: string[]): RepertoireRoot {
  if (path.length === 0) return { ...root, children: [] };
  const parent = path.slice(0, -1);
  const target = path[path.length - 1];
  return mutateAt(root, parent, (children) =>
    children.filter((c) => c.move.san !== target)
  );
}

async function persistPGN(rep: Repertoire, folderUri: string | null) {
  const pgn = generateRepertoirePGN(rep);
  const filename = getSafeFilename(rep.name);
  const dir = (FileSystem.documentDirectory ?? '') + 'chess_pgn/';

  try {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    await FileSystem.writeAsStringAsync(dir + filename, pgn);
  } catch (_) {}

  if (folderUri) {
    try {
      const dirContents = await FileSystem.StorageAccessFramework.readDirectoryAsync(folderUri);
      const existing = dirContents.find((f) => f.includes(filename));
      if (existing) {
        await FileSystem.writeAsStringAsync(existing, pgn);
      } else {
        const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(folderUri, filename, 'text/plain');
        await FileSystem.writeAsStringAsync(fileUri, pgn);
      }
    } catch (_) {}
  }
}

interface RepertoireContextValue {
  repertoires: Repertoire[];
  folderUri: string | null;
  setFolderUri: (uri: string | null) => void;
  createRepertoire: (name: string, color: 'white' | 'black') => Repertoire;
  deleteRepertoire: (id: string) => void;
  addMoveAt: (repId: string, parentPath: string[], move: ChessMove) => void;
  removeBranchAt: (repId: string, path: string[]) => void;
  setCommentAt: (repId: string, path: string[], comment: string) => void;
  getChildrenAt: (repId: string, path: string[]) => MoveNode[];
}

const RepertoireContext = createContext<RepertoireContextValue | null>(null);

export function RepertoireProvider({ children }: { children: React.ReactNode }) {
  const [repertoires, setRepertoires] = useState<Repertoire[]>([]);
  const [folderUri, setFolderUriState] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [raw, folder] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem('@chess_pgn_folder_uri'),
        ]);
        if (raw) setRepertoires(JSON.parse(raw));
        if (folder) setFolderUriState(folder);
      } catch (_) {}
      setLoaded(true);
    })();
  }, []);

  const persist = useCallback((reps: Repertoire[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(reps)).catch(() => {});
  }, []);

  const setFolderUri = useCallback((uri: string | null) => {
    setFolderUriState(uri);
    if (uri) AsyncStorage.setItem('@chess_pgn_folder_uri', uri).catch(() => {});
    else AsyncStorage.removeItem('@chess_pgn_folder_uri').catch(() => {});
  }, []);

  const createRepertoire = useCallback(
    (name: string, color: 'white' | 'black'): Repertoire => {
      const rep: Repertoire = {
        id: genId(),
        name,
        color,
        root: { children: [] },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      // Use functional update so we always prepend onto the LATEST state,
      // not a potentially-stale closure snapshot.
      setRepertoires((prev) => {
        const next = [rep, ...prev];
        persist(next);
        return next;
      });
      return rep;
    },
    [persist]
  );

  const deleteRepertoire = useCallback(
    (id: string) => {
      setRepertoires((prev) => {
        const next = prev.filter((r) => r.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const mutateRepertoire = useCallback(
    (repId: string, fn: (rep: Repertoire) => Repertoire) => {
      setRepertoires((prev) => {
        const next = prev.map((r) => {
          if (r.id !== repId) return r;
          const updated = fn({ ...r, updatedAt: Date.now() });
          persistPGN(updated, folderUri);
          return updated;
        });
        persist(next);
        return next;
      });
    },
    [persist, folderUri]
  );

  const addMoveAt = useCallback(
    (repId: string, parentPath: string[], move: ChessMove) => {
      mutateRepertoire(repId, (rep) => {
        const existingChildren = getChildrenAt(rep.root, parentPath);
        if (existingChildren.find((c) => c.move.san === move.san)) {
          return rep;
        }
        const newNode: MoveNode = { id: genId(), move, children: [] };
        const newRoot = mutateAt(rep.root, parentPath, (ch) => [...ch, newNode]);
        return { ...rep, root: newRoot };
      });
    },
    [mutateRepertoire]
  );

  const removeBranchAt = useCallback(
    (repId: string, path: string[]) => {
      mutateRepertoire(repId, (rep) => ({
        ...rep,
        root: removeNodeAtPath(rep.root, path),
      }));
    },
    [mutateRepertoire]
  );

  const setCommentAt = useCallback(
    (repId: string, path: string[], comment: string) => {
      mutateRepertoire(repId, (rep) => ({
        ...rep,
        root: setCommentAtPath(rep.root, path, comment),
      }));
    },
    [mutateRepertoire]
  );

  const getChildrenAtFn = useCallback(
    (repId: string, path: string[]): MoveNode[] => {
      const rep = repertoires.find((r) => r.id === repId);
      if (!rep) return [];
      return getChildrenAt(rep.root, path);
    },
    [repertoires]
  );

  if (!loaded) return null;

  return (
    <RepertoireContext.Provider
      value={{
        repertoires,
        folderUri,
        setFolderUri,
        createRepertoire,
        deleteRepertoire,
        addMoveAt,
        removeBranchAt,
        setCommentAt,
        getChildrenAt: getChildrenAtFn,
      }}
    >
      {children}
    </RepertoireContext.Provider>
  );
}

export function useRepertoires(): RepertoireContextValue {
  const ctx = useContext(RepertoireContext);
  if (!ctx) throw new Error('useRepertoires must be used within RepertoireProvider');
  return ctx;
}
