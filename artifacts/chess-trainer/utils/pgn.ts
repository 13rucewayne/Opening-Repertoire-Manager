import { Repertoire, RepertoireLine } from '@/types';

export function generateLinePGN(
  line: RepertoireLine,
  repertoireName: string,
  repertoireColor: 'white' | 'black'
): string {
  const today = new Date();
  const date = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;

  const header = [
    `[Event "${repertoireName} - ${line.name}"]`,
    `[Site "Chess Trainer"]`,
    `[Date "${date}"]`,
    `[White "${repertoireColor === 'white' ? 'Repertoire' : '?'}"]`,
    `[Black "${repertoireColor === 'black' ? 'Repertoire' : '?'}"]`,
    `[Result "*"]`,
  ].join('\n');

  let moveText = '';
  for (let i = 0; i < line.moves.length; i++) {
    if (i % 2 === 0) moveText += `${Math.floor(i / 2) + 1}. `;
    moveText += line.moves[i].san + ' ';
  }
  moveText += '*';

  return `${header}\n\n${moveText.trim()}`;
}

export function generateRepertoirePGN(repertoire: Repertoire): string {
  if (repertoire.lines.length === 0) return '';
  return repertoire.lines
    .map((line) => generateLinePGN(line, repertoire.name, repertoire.color))
    .join('\n\n');
}

export function getSafeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_') + '.pgn';
}
