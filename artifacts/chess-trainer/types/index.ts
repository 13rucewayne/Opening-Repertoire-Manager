export interface ChessMove {
  san: string;
  from: string;
  to: string;
  promotion?: string;
}

export interface RepertoireLine {
  id: string;
  name: string;
  moves: ChessMove[];
}

export interface Repertoire {
  id: string;
  name: string;
  color: 'white' | 'black';
  lines: RepertoireLine[];
  createdAt: number;
  updatedAt: number;
}
