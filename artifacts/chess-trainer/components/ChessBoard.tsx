import React, { useCallback, useEffect, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Chess, Square } from 'chess.js';

const SCREEN_WIDTH = Dimensions.get('window').width;
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 24, 420);
const SQ = BOARD_SIZE / 8;

const LIGHT = '#f0d9b5';
const DARK = '#b58863';
const SELECTED = 'rgba(246, 246, 105, 0.9)';
const VALID = 'rgba(20, 85, 30, 0.45)';
const LAST_MOVE = 'rgba(155, 199, 0, 0.45)';

const WP: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

const FILES = 'abcdefgh';

function squareName(row: number, col: number, flipped: boolean): Square {
  if (flipped) {
    return `${FILES[7 - col]}${row + 1}` as Square;
  }
  return `${FILES[col]}${8 - row}` as Square;
}

interface ChessBoardProps {
  chess: Chess;
  flipped?: boolean;
  lastMove?: { from: string; to: string } | null;
  onMove: (from: Square, to: Square) => void;
  disabled?: boolean;
}

export function ChessBoard({
  chess,
  flipped = false,
  lastMove,
  onMove,
  disabled = false,
}: ChessBoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [validSquares, setValidSquares] = useState<Square[]>([]);

  useEffect(() => {
    setSelected(null);
    setValidSquares([]);
  }, [chess.fen()]);

  const handlePress = useCallback(
    (sq: Square) => {
      if (disabled) return;
      const piece = chess.get(sq);

      if (selected) {
        if (validSquares.includes(sq)) {
          onMove(selected, sq);
          setSelected(null);
          setValidSquares([]);
        } else if (piece && piece.color === chess.turn()) {
          setSelected(sq);
          const moves = chess.moves({ square: sq, verbose: true }).map((m) => m.to as Square);
          setValidSquares(moves);
        } else {
          setSelected(null);
          setValidSquares([]);
        }
      } else {
        if (piece && piece.color === chess.turn()) {
          setSelected(sq);
          const moves = chess.moves({ square: sq, verbose: true }).map((m) => m.to as Square);
          setValidSquares(moves);
        }
      }
    },
    [chess, selected, validSquares, onMove, disabled]
  );

  const board = chess.board();

  return (
    <View style={styles.container}>
      {Array.from({ length: 8 }, (_, row) => (
        <View key={row} style={styles.row}>
          {Array.from({ length: 8 }, (_, col) => {
            const sq = squareName(row, col, flipped);
            const isLight = (row + col) % 2 === 0;

            const boardRow = flipped ? 7 - row : row;
            const boardCol = flipped ? 7 - col : col;
            const cell = board[boardRow]?.[boardCol];
            const pieceKey = cell ? `${cell.color}${cell.type.toUpperCase()}` : null;

            const isSelected = selected === sq;
            const isValid = validSquares.includes(sq);
            const isLast = lastMove?.from === sq || lastMove?.to === sq;
            const hasEnemyOnValid = isValid && !!cell;

            const rankLabel = col === 0 ? (flipped ? `${row + 1}` : `${8 - row}`) : null;
            const fileLabel = row === 7 ? (flipped ? FILES[7 - col] : FILES[col]) : null;

            return (
              <TouchableOpacity
                key={col}
                activeOpacity={1}
                style={[
                  styles.square,
                  { backgroundColor: isLight ? LIGHT : DARK },
                  isSelected && { backgroundColor: SELECTED },
                  isLast && !isSelected && { backgroundColor: LAST_MOVE },
                ]}
                onPress={() => handlePress(sq)}
              >
                {isValid && !hasEnemyOnValid && (
                  <View style={styles.validDot} />
                )}
                {hasEnemyOnValid && (
                  <View style={styles.captureRing} />
                )}
                {pieceKey && (
                  <Text
                    style={[
                      styles.piece,
                      cell?.color === 'w' ? styles.whitePiece : styles.blackPiece,
                    ]}
                  >
                    {WP[pieceKey]}
                  </Text>
                )}
                {rankLabel && (
                  <Text style={[styles.rankLabel, isLight ? styles.darkCoord : styles.lightCoord]}>
                    {rankLabel}
                  </Text>
                )}
                {fileLabel && (
                  <Text style={[styles.fileLabel, isLight ? styles.darkCoord : styles.lightCoord]}>
                    {fileLabel}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    alignSelf: 'center',
    borderWidth: 2,
    borderColor: '#8b6914',
    borderRadius: 2,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    width: SQ,
    height: SQ,
    alignItems: 'center',
    justifyContent: 'center',
  },
  piece: {
    fontSize: SQ * 0.72,
    lineHeight: SQ * 0.88,
    includeFontPadding: false,
    textAlign: 'center',
  },
  whitePiece: {
    color: '#fff8f0',
    textShadowColor: '#2c1a00',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  blackPiece: {
    color: '#1a0a00',
    textShadowColor: 'rgba(255,255,255,0.5)',
    textShadowOffset: { width: 0, height: 0.5 },
    textShadowRadius: 1,
  },
  validDot: {
    position: 'absolute',
    width: SQ * 0.32,
    height: SQ * 0.32,
    borderRadius: SQ * 0.16,
    backgroundColor: VALID,
    zIndex: 2,
  },
  captureRing: {
    position: 'absolute',
    width: SQ * 0.9,
    height: SQ * 0.9,
    borderRadius: SQ * 0.45,
    borderWidth: SQ * 0.1,
    borderColor: VALID,
    zIndex: 2,
  },
  rankLabel: {
    position: 'absolute',
    top: 1,
    left: 2,
    fontSize: 9,
    fontWeight: '700',
  },
  fileLabel: {
    position: 'absolute',
    bottom: 1,
    right: 3,
    fontSize: 9,
    fontWeight: '700',
  },
  darkCoord: { color: DARK },
  lightCoord: { color: LIGHT },
});
