import { Chess } from 'chess.js';
import { MoveNode, Repertoire, RepertoireRoot } from '@/types';

// ── ID generation ──────────────────────────────────────────────────────────────

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── Move counting ──────────────────────────────────────────────────────────────

function countNodes(children: MoveNode[]): number {
  return children.reduce((acc, c) => acc + 1 + countNodes(c.children), 0);
}

export function countRepertoireMoves(rep: Repertoire): number {
  return countNodes(rep.root.children);
}

// ── PGN generation ─────────────────────────────────────────────────────────────

function buildPGNMoves(
  children: MoveNode[],
  moveNum: number,
  whiteTurn: boolean,
  isFirst: boolean
): string {
  if (children.length === 0) return '';
  const [main, ...variations] = children;

  let result = '';

  if (whiteTurn || isFirst) {
    result += `${moveNum}. ${main.move.san}`;
  } else {
    result += main.move.san;
  }

  if (main.comment) result += ` { ${main.comment} }`;

  for (const v of variations) {
    result += ` ( ${whiteTurn ? moveNum + '.' : moveNum + '...'} ${v.move.san}`;
    if (v.comment) result += ` { ${v.comment} }`;
    result += buildPGNMoves(v.children, whiteTurn ? moveNum + 1 : moveNum, !whiteTurn, false);
    result += ' )';
  }

  const nextMoveNum = whiteTurn ? moveNum : moveNum + 1;
  const continuation = buildPGNMoves(main.children, nextMoveNum, !whiteTurn, false);
  if (continuation) result += ' ' + continuation;

  return result;
}

export function generateRepertoirePGN(rep: Repertoire): string {
  const today = new Date();
  const date = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  const header = [
    `[Event "${rep.name}"]`,
    `[Site "Chess Trainer"]`,
    `[Date "${date}"]`,
    `[White "${rep.color === 'white' ? 'Repertoire' : '?'}"]`,
    `[Black "${rep.color === 'black' ? 'Repertoire' : '?'}"]`,
    `[Result "*"]`,
  ].join('\n');

  if (rep.root.comment) {
    const comment = `{ ${rep.root.comment} } `;
    const moves = buildPGNMoves(rep.root.children, 1, true, true);
    return `${header}\n\n${comment}${moves} *`.trim();
  }

  const moves = buildPGNMoves(rep.root.children, 1, true, true);
  if (!moves) return `${header}\n\n*`;
  return `${header}\n\n${moves} *`;
}

export function getSafeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_') + '.pgn';
}

// ── Path enumeration ───────────────────────────────────────────────────────────

export function enumerateAllPaths(root: RepertoireRoot): string[][] {
  const paths: string[][] = [];
  function dfs(children: MoveNode[], current: string[]) {
    if (children.length === 0) {
      if (current.length > 0) paths.push([...current]);
      return;
    }
    for (const child of children) {
      dfs(child.children, [...current, child.move.san]);
    }
  }
  dfs(root.children, []);
  return paths;
}

export function shufflePaths(paths: string[][]): string[][] {
  const a = [...paths];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function getCommentAtPath(root: RepertoireRoot, path: string[]): string | undefined {
  if (path.length === 0) return root.comment;
  let children = root.children;
  let node: MoveNode | undefined;
  for (const san of path) {
    node = children.find((c) => c.move.san === san);
    if (!node) return undefined;
    children = node.children;
  }
  return node?.comment;
}

// ── PGN import: tokeniser ──────────────────────────────────────────────────────

type PGNToken =
  | { type: 'move'; san: string }
  | { type: 'comment'; text: string }
  | { type: 'open_var' }
  | { type: 'close_var' }
  | { type: 'result' }
  | { type: 'move_num' };

function tokenizePGNBody(body: string): PGNToken[] {
  const tokens: PGNToken[] = [];
  let i = 0;

  while (i < body.length) {
    const ch = body[i];

    if (/\s/.test(ch)) { i++; continue; }

    if (ch === '{') {
      const end = body.indexOf('}', i + 1);
      if (end < 0) { i = body.length; continue; }
      tokens.push({ type: 'comment', text: body.slice(i + 1, end).trim() });
      i = end + 1;
      continue;
    }

    if (ch === ';') {
      while (i < body.length && body[i] !== '\n') i++;
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'open_var' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'close_var' }); i++; continue; }

    if (ch === '<') {
      const end = body.indexOf('>', i + 1);
      i = end >= 0 ? end + 1 : body.length;
      continue;
    }

    let j = i;
    while (j < body.length && !/[\s{}()<>;]/.test(body[j])) j++;
    const word = body.slice(i, j);
    i = j;
    if (!word) continue;

    if (word === '*' || word === '1-0' || word === '0-1' || word === '1/2-1/2') {
      tokens.push({ type: 'result' });
      continue;
    }

    if (/^\d+\.+$/.test(word) || /^\d+$/.test(word)) {
      tokens.push({ type: 'move_num' });
      continue;
    }

    if (/^\$\d+$/.test(word)) continue;

    tokens.push({ type: 'move', san: word });
  }

  return tokens;
}

// ── PGN import: recursive variation parser ─────────────────────────────────────

function parseVariation(
  tokens: PGNToken[],
  startIdx: number,
  chess: Chess,
  parentChildren: MoveNode[]
): number {
  let i = startIdx;
  let currentChildren = parentChildren;
  let lastFen: string | null = null;
  let lastParentChildren: MoveNode[] | null = null;
  let lastNode: MoveNode | null = null;

  while (i < tokens.length) {
    const tok = tokens[i];

    if (tok.type === 'result') {
      i++;
      break;
    }

    if (tok.type === 'close_var') {
      i++;
      break;
    }

    if (tok.type === 'move_num') {
      i++;
      continue;
    }

    if (tok.type === 'comment') {
      i++;
      if (lastNode) lastNode.comment = tok.text;
      continue;
    }

    if (tok.type === 'open_var') {
      i++;
      if (lastFen !== null && lastParentChildren !== null) {
        const varChess = new Chess(lastFen);
        i = parseVariation(tokens, i, varChess, lastParentChildren);
      } else {
        // No prior move context — skip this variation
        let depth = 1;
        while (i < tokens.length && depth > 0) {
          if (tokens[i].type === 'open_var') depth++;
          else if (tokens[i].type === 'close_var') depth--;
          i++;
        }
      }
      continue;
    }

    if (tok.type === 'move') {
      i++;
      lastFen = chess.fen();
      lastParentChildren = currentChildren;

      let result: ReturnType<Chess['move']> | null = null;
      try { result = chess.move(tok.san); } catch (_) {}
      if (!result) continue;

      const node: MoveNode = {
        id: genId(),
        move: { san: result.san, from: result.from as string, to: result.to as string },
        children: [],
      };
      currentChildren.push(node);
      lastNode = node;
      currentChildren = node.children;
      continue;
    }

    i++;
  }

  return i;
}

// ── PGN import: header parser ──────────────────────────────────────────────────

function parsePGNHeaders(text: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const regex = /\[(\w+)\s+"([^"]*)"\]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    headers[m[1]] = m[2];
  }
  return headers;
}

// ── PGN import: public API ─────────────────────────────────────────────────────

export interface ParsedPGN {
  name: string;
  color: 'white' | 'black';
  root: RepertoireRoot;
  moveCount: number;
}

export function parsePGN(pgnText: string): ParsedPGN {
  const headers = parsePGNHeaders(pgnText);
  const rawEvent = headers['Event'] ?? '';
  const name =
    rawEvent && rawEvent !== '?' && rawEvent !== 'Chess Trainer'
      ? rawEvent
      : 'Imported Repertoire';

  const color: 'white' | 'black' =
    headers['Black'] === 'Repertoire' ? 'black' : 'white';

  const lastBracket = pgnText.lastIndexOf(']');
  const body = lastBracket >= 0 ? pgnText.slice(lastBracket + 1) : pgnText;

  const tokens = tokenizePGNBody(body);
  const chess = new Chess();
  const root: RepertoireRoot = { children: [] };
  parseVariation(tokens, 0, chess, root.children);

  return { name, color, root, moveCount: countNodes(root.children) };
}

// ── Tree merge ─────────────────────────────────────────────────────────────────

function mergeChildren(existing: MoveNode[], incoming: MoveNode[]): MoveNode[] {
  const result = existing.map((n) => ({ ...n, children: [...n.children] }));

  for (const inc of incoming) {
    const idx = result.findIndex((n) => n.move.san === inc.move.san);
    if (idx >= 0) {
      result[idx] = {
        ...result[idx],
        children: mergeChildren(result[idx].children, inc.children),
      };
    } else {
      result.push({ ...inc, id: genId() });
    }
  }

  return result;
}

export function mergeRepertoireRoots(
  existing: RepertoireRoot,
  incoming: RepertoireRoot
): RepertoireRoot {
  return {
    ...existing,
    children: mergeChildren(existing.children, incoming.children),
  };
}
