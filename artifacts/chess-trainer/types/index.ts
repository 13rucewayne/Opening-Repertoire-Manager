export interface ChessMove {
  san: string;
  from: string;
  to: string;
  promotion?: string;
}

export interface MoveNode {
  id: string;
  move: ChessMove;
  comment?: string;
  children: MoveNode[];
}

export interface RepertoireRoot {
  comment?: string;
  children: MoveNode[];
}

export interface Repertoire {
  id: string;
  name: string;
  color: 'white' | 'black';
  root: RepertoireRoot;
  createdAt: number;
  updatedAt: number;
}
