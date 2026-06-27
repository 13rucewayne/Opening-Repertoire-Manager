import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ChessMove, Repertoire, RepertoireLine } from '@/types';
import { saveRepertoirePGN } from '@/utils/storage';

const STORAGE_KEY = '@chess_repertoires';

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

interface RepertoireContextValue {
  repertoires: Repertoire[];
  folderUri: string | null;
  setFolderUri: (uri: string | null) => void;
  createRepertoire: (name: string, color: 'white' | 'black') => Repertoire;
  updateRepertoire: (id: string, updates: Partial<Pick<Repertoire, 'name' | 'color'>>) => void;
  deleteRepertoire: (id: string) => void;
  addLine: (repertoireId: string, name: string, moves: ChessMove[]) => RepertoireLine;
  updateLine: (repertoireId: string, lineId: string, name: string, moves: ChessMove[]) => void;
  deleteLine: (repertoireId: string, lineId: string) => void;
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

  const autoSave = useCallback(
    (rep: Repertoire, folder: string | null) => {
      saveRepertoirePGN(rep, folder).catch(() => {});
    },
    []
  );

  const setFolderUri = useCallback(
    (uri: string | null) => {
      setFolderUriState(uri);
      if (uri) {
        AsyncStorage.setItem('@chess_pgn_folder_uri', uri).catch(() => {});
      } else {
        AsyncStorage.removeItem('@chess_pgn_folder_uri').catch(() => {});
      }
    },
    []
  );

  const createRepertoire = useCallback(
    (name: string, color: 'white' | 'black'): Repertoire => {
      const rep: Repertoire = {
        id: genId(),
        name,
        color,
        lines: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      const next = [rep, ...repertoires];
      setRepertoires(next);
      persist(next);
      return rep;
    },
    [repertoires, persist]
  );

  const updateRepertoire = useCallback(
    (id: string, updates: Partial<Pick<Repertoire, 'name' | 'color'>>) => {
      setRepertoires((prev) => {
        const next = prev.map((r) =>
          r.id === id ? { ...r, ...updates, updatedAt: Date.now() } : r
        );
        persist(next);
        const updated = next.find((r) => r.id === id);
        if (updated) autoSave(updated, folderUri);
        return next;
      });
    },
    [persist, autoSave, folderUri]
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

  const addLine = useCallback(
    (repertoireId: string, name: string, moves: ChessMove[]): RepertoireLine => {
      const line: RepertoireLine = { id: genId(), name, moves };
      setRepertoires((prev) => {
        const next = prev.map((r) => {
          if (r.id !== repertoireId) return r;
          const updated = { ...r, lines: [...r.lines, line], updatedAt: Date.now() };
          autoSave(updated, folderUri);
          return updated;
        });
        persist(next);
        return next;
      });
      return line;
    },
    [persist, autoSave, folderUri]
  );

  const updateLine = useCallback(
    (repertoireId: string, lineId: string, name: string, moves: ChessMove[]) => {
      setRepertoires((prev) => {
        const next = prev.map((r) => {
          if (r.id !== repertoireId) return r;
          const updated = {
            ...r,
            lines: r.lines.map((l) => (l.id === lineId ? { ...l, name, moves } : l)),
            updatedAt: Date.now(),
          };
          autoSave(updated, folderUri);
          return updated;
        });
        persist(next);
        return next;
      });
    },
    [persist, autoSave, folderUri]
  );

  const deleteLine = useCallback(
    (repertoireId: string, lineId: string) => {
      setRepertoires((prev) => {
        const next = prev.map((r) => {
          if (r.id !== repertoireId) return r;
          const updated = {
            ...r,
            lines: r.lines.filter((l) => l.id !== lineId),
            updatedAt: Date.now(),
          };
          autoSave(updated, folderUri);
          return updated;
        });
        persist(next);
        return next;
      });
    },
    [persist, autoSave, folderUri]
  );

  if (!loaded) return null;

  return (
    <RepertoireContext.Provider
      value={{
        repertoires,
        folderUri,
        setFolderUri,
        createRepertoire,
        updateRepertoire,
        deleteRepertoire,
        addLine,
        updateLine,
        deleteLine,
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
