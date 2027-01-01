import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { Check, X } from "lucide-react";
import type { PuzzleRecord } from "@chess-master/schemas";
import { getPuzzle } from "../services/api/puzzles.api";
import { usePageMeta } from "../lib/seo";
import { fenTurn } from "../components/puzzles/puzzleBoard";
import {
  createPuzzleChess,
  loadSolutionSans,
  uciToMove,
  type PromotionPiece,
} from "../components/puzzles/puzzlePgn";
import { StockfishEngine } from "../components/puzzles/stockfishEngine";

type SolveStatus =
  | "loading"
  | "opponent"
  | "player"
  | "incorrect"
  | "solved"
  | "error";

type BoardArrow = {
  startSquare: string;
  endSquare: string;
  color: string;
};

const AUTO_MOVE_DELAY_MS = 450;
const BEST_MOVE_ARROW_COLOR = "#2F6B3A";

function solverOrientation(fen: string): "white" | "black" {
  return fenTurn(fen) === "w" ? "black" : "white";
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const SolvePuzzle: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const puzzleId = Number(id);
  const hasValidPuzzleId = Number.isInteger(puzzleId) && puzzleId > 0;

  const [puzzle, setPuzzle] = useState<PuzzleRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<SolveStatus>("loading");
  const [boardFen, setBoardFen] = useState("");
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [bestMoveArrow, setBestMoveArrow] = useState<BoardArrow | null>(null);
  const [mistakeSquares, setMistakeSquares] = useState<{
    from: string;
    to: string;
  } | null>(null);

  const chessRef = useRef<Chess | null>(null);
  const solutionRef = useRef<string[]>([]);
  const moveIndexRef = useRef(0);
  const engineRef = useRef<StockfishEngine | null>(null);
  const sessionRef = useRef(0);
  const analysisRef = useRef(0);
  const statusRef = useRef<SolveStatus>("loading");

  statusRef.current = status;

  usePageMeta({
    title: puzzle?.title || "Solve puzzle",
    description: puzzle?.description || undefined,
    canonicalPath: hasValidPuzzleId ? `/puzzles/${puzzleId}` : undefined,
    robots: puzzle ? undefined : "noindex",
  });

  const orientation = useMemo(
    () => (puzzle ? solverOrientation(puzzle.fen) : "white"),
    [puzzle]
  );

  const syncBoard = (chess: Chess, move?: { from: string; to: string } | null) => {
    setBoardFen(chess.fen());
    setLastMove(move ?? null);
    setSelectedSquare(null);
    setPendingPromotion(null);
  };

  const playOpponentMoves = async (session: number) => {
    const chess = chessRef.current;
    if (!chess) return;

    setStatus("opponent");
    setBestMoveArrow(null);
    setMistakeSquares(null);

    while (
      session === sessionRef.current &&
      moveIndexRef.current < solutionRef.current.length &&
      moveIndexRef.current % 2 === 0
    ) {
      await wait(AUTO_MOVE_DELAY_MS);
      if (session !== sessionRef.current || !chessRef.current) return;

      const san = solutionRef.current[moveIndexRef.current];
      const played = chessRef.current.move(san);
      if (!played) {
        setStatus("error");
        setLoadError("This puzzle solution could not be played.");
        return;
      }
      moveIndexRef.current += 1;
      syncBoard(chessRef.current, { from: played.from, to: played.to });
    }

    if (session !== sessionRef.current) return;
    if (moveIndexRef.current >= solutionRef.current.length) {
      setStatus("solved");
      return;
    }
    setStatus("player");
  };

  const startPuzzle = (record: PuzzleRecord) => {
    const sans = loadSolutionSans(record.fen, record.solution);
    if (!sans) {
      setStatus("error");
      setLoadError("This puzzle solution could not be read.");
      return;
    }

    const chess = createPuzzleChess(record.fen);
    chessRef.current = chess;
    solutionRef.current = sans;
    moveIndexRef.current = 0;
    sessionRef.current += 1;
    analysisRef.current += 1;
    const session = sessionRef.current;

    syncBoard(chess, null);
    setBestMoveArrow(null);
    setMistakeSquares(null);
    void playOpponentMoves(session);
  };

  useEffect(() => {
    const engine = new StockfishEngine();
    engineRef.current = engine;
    engine.init().catch(() => {
      // Analysis is optional feedback after a wrong move.
    });

    return () => {
      engine.dispose();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!hasValidPuzzleId) {
      setLoading(false);
      setLoadError("This puzzle id is not valid.");
      setStatus("error");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setPuzzle(null);
    setStatus("loading");

    getPuzzle(puzzleId)
      .then((record) => {
        if (cancelled) return;
        setPuzzle(record);
        startPuzzle(record);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setLoadError(err.message || "Could not load the puzzle.");
          setStatus("error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      sessionRef.current += 1;
      analysisRef.current += 1;
    };
    // startPuzzle is recreated each render; loading is keyed by puzzle id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasValidPuzzleId, puzzleId]);

  const analyzeMistake = async (fen: string, session: number, analysis: number) => {
    setBestMoveArrow(null);

    const engine = engineRef.current;
    if (!engine) return;

    try {
      const uci = await engine.bestMove(fen);
      if (session !== sessionRef.current || analysis !== analysisRef.current) {
        return;
      }
      const parsed = uciToMove(uci);
      if (parsed) {
        setBestMoveArrow({
          startSquare: parsed.from,
          endSquare: parsed.to,
          color: BEST_MOVE_ARROW_COLOR,
        });
      }
    } catch {
      // Keep the red incorrect-move message even if analysis fails.
    }
  };

  const applyPlayerMove = (
    from: string,
    to: string,
    promotion?: PromotionPiece
  ) => {
    const chess = chessRef.current;
    if (!chess || statusRef.current !== "player") return false;

    try {
      const played = chess.move({ from, to, promotion });
      if (!played) return false;

      const expected = solutionRef.current[moveIndexRef.current];
      syncBoard(chess, { from: played.from, to: played.to });

      if (played.san !== expected) {
        analysisRef.current += 1;
        setMistakeSquares({ from: played.from, to: played.to });
        setStatus("incorrect");
        if (!chess.isGameOver()) {
          void analyzeMistake(
            chess.fen(),
            sessionRef.current,
            analysisRef.current
          );
        }
        return true;
      }

      moveIndexRef.current += 1;
      if (moveIndexRef.current >= solutionRef.current.length) {
        setStatus("solved");
        return true;
      }

      void playOpponentMoves(sessionRef.current);
      return true;
    } catch {
      return false;
    }
  };

  const handleDrop = ({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }) => {
    if (!targetSquare || statusRef.current !== "player" || !chessRef.current) {
      return false;
    }
    const piece = chessRef.current.get(sourceSquare as any);
    const isPromotion =
      piece?.type === "p" &&
      ((piece.color === "w" && targetSquare[1] === "8") ||
        (piece.color === "b" && targetSquare[1] === "1"));

    if (isPromotion) {
      const legal = chessRef.current
        .moves({ square: sourceSquare as any, verbose: true })
        .some((move) => move.to === targetSquare);
      if (!legal) return false;
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return false;
    }

    return applyPlayerMove(sourceSquare, targetSquare);
  };

  const handleSquareClick = (square: string) => {
    if (statusRef.current !== "player" || !chessRef.current) return;
    if (!selectedSquare) {
      const piece = chessRef.current.get(square as any);
      if (piece && piece.color === chessRef.current.turn()) {
        setSelectedSquare(square);
      }
      return;
    }
    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }
    handleDrop({ sourceSquare: selectedSquare, targetSquare: square });
  };

  const resetPuzzle = () => {
    if (!puzzle) return;
    startPuzzle(puzzle);
  };

  if (!hasValidPuzzleId || (!loading && loadError && !puzzle)) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-8 max-w-md text-center">
          <h1
            className="text-2xl text-[#1F1109] mb-2"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Puzzle not found
          </h1>
          <p className="text-[#5C4631]">
            {loadError || "This puzzle could not be loaded."}
          </p>
        </div>
      </div>
    );
  }

  if (loading || !puzzle) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <p className="text-[#5C4631]">Loading puzzle...</p>
      </div>
    );
  }

  const canPlay = status === "player";
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = { backgroundColor: "rgba(184, 137, 61, 0.28)" };
    squareStyles[lastMove.to] = { backgroundColor: "rgba(184, 137, 61, 0.4)" };
  }
  if (mistakeSquares) {
    squareStyles[mistakeSquares.from] = {
      backgroundColor: "rgba(185, 64, 64, 0.35)",
    };
    squareStyles[mistakeSquares.to] = {
      backgroundColor: "rgba(185, 64, 64, 0.5)",
    };
  }
  if (bestMoveArrow) {
    squareStyles[bestMoveArrow.startSquare] = {
      backgroundColor: "rgba(47, 107, 58, 0.28)",
    };
    squareStyles[bestMoveArrow.endSquare] = {
      backgroundColor: "rgba(47, 107, 58, 0.4)",
    };
  }
  if (selectedSquare) {
    squareStyles[selectedSquare] = {
      backgroundColor: "rgba(184, 137, 61, 0.45)",
    };
  }

  return (
    <div className="bg-[#FAF5EB] min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[min(720px,calc(100vh-7.5rem))_280px] gap-4 items-start justify-center">
          <div className="w-full max-w-[min(720px,calc(100vh-7.5rem))] mx-auto lg:mx-0">
            <div className="w-full aspect-square lg:h-[min(720px,calc(100vh-7.5rem))] lg:w-[min(720px,calc(100vh-7.5rem))]">
              <Chessboard
                options={{
                  id: `solve-puzzle-${puzzle.id}`,
                  position: boardFen,
                  boardOrientation: orientation,
                  allowDragging: canPlay,
                  allowDrawingArrows: false,
                  arrows: bestMoveArrow ? [bestMoveArrow] : [],
                  clearArrowsOnPositionChange: false,
                  onPieceDrop: handleDrop,
                  onSquareClick: ({ square }) => handleSquareClick(square),
                  squareStyles,
                  canDragPiece: ({ piece }) =>
                    canPlay &&
                    piece.pieceType[0] ===
                      (orientation === "white" ? "w" : "b"),
                }}
              />
            </div>
            {pendingPromotion && (
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="text-sm text-[#5C4631] self-center">
                  Promote to
                </span>
                {(["q", "r", "b", "n"] as PromotionPiece[]).map((piece) => (
                  <button
                    key={piece}
                    type="button"
                    onClick={() =>
                      applyPlayerMove(
                        pendingPromotion.from,
                        pendingPromotion.to,
                        piece
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#1F1109]/[0.12] bg-white text-sm uppercase"
                  >
                    {piece}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-4">
            <h1
              className="text-xl font-medium text-[#1F1109] leading-tight"
              style={{ fontFamily: "Georgia, 'Playfair Display', serif" }}
            >
              {puzzle.title}
            </h1>
            {puzzle.description && (
              <p className="mt-2 text-sm text-[#5C4631] leading-relaxed">
                {puzzle.description}
              </p>
            )}
            <button
              type="button"
              onClick={resetPuzzle}
              className="mt-4 px-4 py-2 rounded-lg border border-[#1F1109]/[0.12] bg-white text-sm"
            >
              Reset
            </button>
            {status === "solved" && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-green-700">
                <Check className="h-5 w-5 shrink-0" aria-hidden />
                Well done
              </p>
            )}
            {status === "incorrect" && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-red-700">
                <X className="h-5 w-5 shrink-0" aria-hidden />
                That's not the best move
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SolvePuzzle;
