import type { PositionDataType } from "react-chessboard";
import { puzzleFenSchema } from "@chess-master/schemas";

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function isSetupFen(fen: string) {
  return puzzleFenSchema.safeParse(fen).success;
}

export function fenTurn(fen: string): "w" | "b" {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

/** White to move is shown from Black's side; Black to move from White's side. */
export function boardOrientationForTurn(turn: "w" | "b"): "white" | "black" {
  return turn === "w" ? "black" : "white";
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export const WHITE_PIECES = ["wK", "wQ", "wR", "wB", "wN", "wP"] as const;
export const BLACK_PIECES = ["bK", "bQ", "bR", "bB", "bN", "bP"] as const;

export function fenToPosition(fen: string): PositionDataType {
  const placement = fen.split(" ")[0] ?? "";
  const position: PositionDataType = {};
  const ranks = placement.split("/");

  ranks.forEach((rank, rankIndex) => {
    let fileIndex = 0;
    for (const char of rank) {
      if (/\d/.test(char)) {
        fileIndex += Number(char);
        continue;
      }
      const square = `${FILES[fileIndex]}${8 - rankIndex}`;
      const color = char === char.toUpperCase() ? "w" : "b";
      position[square] = { pieceType: `${color}${char.toUpperCase()}` };
      fileIndex += 1;
    }
  });

  return position;
}

function pieceToFenChar(pieceType: string): string {
  const color = pieceType[0];
  const role = pieceType[1] ?? "";
  return color === "w" ? role.toUpperCase() : role.toLowerCase();
}

function detectCastling(position: PositionDataType): string {
  let rights = "";
  if (position.e1?.pieceType === "wK" && position.h1?.pieceType === "wR") {
    rights += "K";
  }
  if (position.e1?.pieceType === "wK" && position.a1?.pieceType === "wR") {
    rights += "Q";
  }
  if (position.e8?.pieceType === "bK" && position.h8?.pieceType === "bR") {
    rights += "k";
  }
  if (position.e8?.pieceType === "bK" && position.a8?.pieceType === "bR") {
    rights += "q";
  }
  return rights || "-";
}

export function positionToFen(
  position: PositionDataType,
  turn: "w" | "b"
): string {
  const ranks: string[] = [];

  for (let rank = 8; rank >= 1; rank -= 1) {
    let empty = 0;
    let row = "";
    for (const file of FILES) {
      const piece = position[`${file}${rank}`];
      if (!piece) {
        empty += 1;
        continue;
      }
      if (empty) {
        row += String(empty);
        empty = 0;
      }
      row += pieceToFenChar(piece.pieceType);
    }
    if (empty) row += String(empty);
    ranks.push(row);
  }

  return `${ranks.join("/")} ${turn} ${detectCastling(position)} - 0 1`;
}

export function placePiece(
  position: PositionDataType,
  square: string,
  pieceType: string
): PositionDataType {
  const next = { ...position };
  if (pieceType === "wK" || pieceType === "bK") {
    for (const [key, piece] of Object.entries(next)) {
      if (piece.pieceType === pieceType) {
        delete next[key];
      }
    }
  }
  next[square] = { pieceType };
  return next;
}
