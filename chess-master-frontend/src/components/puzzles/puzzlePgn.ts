import { Chess, type Square } from "chess.js";

export type PromotionPiece = "q" | "r" | "b" | "n";

export function createPuzzleChess(fen: string) {
  return new Chess(fen, { skipValidation: true });
}

export function pgnMoveText(pgn: string) {
  return pgn.replace(/\[.*?\]\s*/g, "").trim();
}

export function parsePgnSans(pgn: string): string[] {
  return pgnMoveText(pgn)
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;.*$/gm, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ")
    .replace(/\d+\.+/g, " ")
    .replace(/\.{2,}/g, " ")
    .replace(/1-0|0-1|1\/2-1\/2|\*/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function loadSolutionSans(fen: string, pgn: string): string[] | null {
  try {
    const chess = createPuzzleChess(fen);
    const sans: string[] = [];
    for (const san of parsePgnSans(pgn)) {
      const move = chess.move(san);
      if (!move) return null;
      sans.push(move.san);
    }
    return sans.length > 0 ? sans : null;
  } catch {
    return null;
  }
}

export function uciToMove(uci: string): {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
} | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: (uci[4] as PromotionPiece | undefined) || undefined,
  };
}

export function sanFromUci(fen: string, uci: string): string | null {
  const parsed = uciToMove(uci);
  if (!parsed) return null;
  try {
    const chess = createPuzzleChess(fen);
    return chess.move(parsed)?.san ?? null;
  } catch {
    return null;
  }
}

export function playSan(chess: Chess, san: string) {
  return chess.move(san);
}
