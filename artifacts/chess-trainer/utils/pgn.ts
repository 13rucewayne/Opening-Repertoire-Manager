import { MoveNode, Repertoire, RepertoireRoot } from '@/types';

function countNodes(children: MoveNode[]): number {
  return children.reduce((acc, c) => acc + 1 + countNodes(c.children), 0);
}

export function countRepertoireMoves(rep: Repertoire): number {
  return countNodes(rep.root.children);
}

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
