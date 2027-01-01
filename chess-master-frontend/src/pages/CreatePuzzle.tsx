import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Chess } from "chess.js";
import {
  Chessboard,
  ChessboardProvider,
  SparePiece,
  type PieceDropHandlerArgs,
  type PositionDataType,
} from "react-chessboard";
import {
  PuzzleCategory,
  PuzzleDifficulty,
  PuzzleStatus,
  type PuzzleRecord,
} from "@chess-master/schemas";
import { useUser } from "../contexts/UserContext";
import {
  createPuzzle,
  getPuzzle,
  updatePuzzle,
} from "../services/api/puzzles.api";
import { usePageMeta } from "../lib/seo";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Label } from "../components/ui/label";
import {
  BLACK_PIECES,
  START_FEN,
  WHITE_PIECES,
  boardOrientationForTurn,
  fenToPosition,
  fenTurn,
  isSetupFen,
  placePiece,
  positionToFen,
} from "../components/puzzles/puzzleBoard";
import { createSlotFieldClass, createSlotSelectClass } from "../components/slots/create-slot-modal/fieldStyles";

type Step = "setup" | "solution" | "details";
type PromotionPiece = "q" | "r" | "b" | "n";

const STEPS: { id: Step; label: string }[] = [
  { id: "setup", label: "Initial state" },
  { id: "solution", label: "Solution" },
  { id: "details", label: "Description" },
];

const CATEGORY_OPTIONS = Object.values(PuzzleCategory);
const DIFFICULTY_OPTIONS = Object.values(PuzzleDifficulty);

function formatLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function createPuzzleChess(fen?: string) {
  return fen ? new Chess(fen, { skipValidation: true }) : new Chess();
}

function normalizeFen(fen: string) {
  return createPuzzleChess(fen).fen();
}

function pgnMoveText(pgn: string) {
  return pgn.replace(/\[.*?\]\s*/g, "").trim();
}

function formatSolutionPgn(chess: Chess, startFen: string) {
  const moves = pgnMoveText(chess.pgn());
  if (!moves) return "";
  if (normalizeFen(startFen) === new Chess().fen()) {
    return moves;
  }
  return `[SetUp "1"]\n[FEN "${normalizeFen(startFen)}"]\n\n${moves}`;
}

function playPgnMoves(chess: Chess, pgn: string) {
  const tokens = pgnMoveText(pgn)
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

  for (const san of tokens) {
    chess.move(san);
  }
}

function loadSolutionPgn(pgn: string, startFen: string): Chess | null {
  const trimmed = pgn.trim();
  try {
    const headerFen = trimmed.match(/\[FEN\s+"([^"]+)"\]/i)?.[1];
    if (headerFen && normalizeFen(headerFen) !== normalizeFen(startFen)) {
      return null;
    }
    const chess = createPuzzleChess(startFen);
    if (trimmed) {
      playPgnMoves(chess, trimmed);
    }
    return chess;
  } catch {
    return null;
  }
}

function StepProgress({
  step,
  stepIndex,
}: {
  step: Step;
  stepIndex: number;
}) {
  return (
    <div className="flex items-center justify-center gap-2 h-5">
      <ol className="flex items-center gap-1.5" aria-label="Puzzle creation progress">
        {STEPS.map((item, index) => {
          const isActive = item.id === step;
          const isComplete = index < stepIndex;
          return (
            <li key={item.id} className="leading-none">
              <span
                className={`block w-1.5 h-1.5 rounded-full ${
                  isActive || isComplete
                    ? "bg-[#3D2817]"
                    : "bg-[#1F1109]/20"
                }`}
                aria-current={isActive ? "step" : undefined}
                aria-label={item.label}
              />
            </li>
          );
        })}
      </ol>
      <p className="text-sm leading-none text-[#5C4631]">{STEPS[stepIndex].label}</p>
    </div>
  );
}

function StepNav({
  step,
  saving,
  saveLabel,
  onPrevious,
  onNext,
}: {
  step: Step;
  saving: boolean;
  saveLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-center gap-3">
      <button
        type="button"
        onClick={onPrevious}
        disabled={step === "setup"}
        className="px-5 py-2.5 rounded-lg border border-[#1F1109]/[0.12] bg-white text-sm disabled:opacity-40"
      >
        Previous
      </button>
      {step === "details" ? (
        <button
          type="submit"
          form="puzzle-details-form"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#3D2817] text-[#F4ECDD] font-medium disabled:opacity-50"
        >
          {saving ? "Saving..." : saveLabel}
        </button>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className="px-5 py-2.5 rounded-lg bg-[#B8893D] text-[#1F1109] font-medium hover:bg-[#A67B30]"
        >
          Next
        </button>
      )}
    </div>
  );
}

function SparePieceRow({
  pieces,
  selectedPiece,
  onSelect,
}: {
  pieces: readonly string[];
  selectedPiece: string | "erase" | null;
  onSelect: (pieceType: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {pieces.map((pieceType) => (
        <button
          key={pieceType}
          type="button"
          onClick={() => onSelect(pieceType)}
          className={`w-10 h-10 rounded-md border bg-white p-0.5 ${
            selectedPiece === pieceType
              ? "border-[#B8893D] ring-2 ring-[#B8893D]/40"
              : "border-[#1F1109]/[0.12]"
          }`}
          aria-label={`Place ${pieceType}`}
        >
          <SparePiece pieceType={pieceType} />
        </button>
      ))}
    </div>
  );
}

const CreatePuzzle: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = id != null;
  const puzzleId = id ? Number(id) : null;
  const hasValidPuzzleId =
    puzzleId != null && Number.isInteger(puzzleId) && puzzleId > 0;
  usePageMeta({
    title: isEdit ? "Update puzzle" : "Create puzzle",
    robots: "noindex",
  });
  const { user } = useUser();

  const [step, setStep] = useState<Step>("setup");
  const [setupPosition, setSetupPosition] = useState<PositionDataType>(() =>
    fenToPosition(START_FEN)
  );
  const [turn, setTurn] = useState<"w" | "b">("w");
  const [selectedPiece, setSelectedPiece] = useState<string | "erase" | null>(
    null
  );
  const [fenDraft, setFenDraft] = useState(START_FEN);
  const fenInputFocused = useRef(false);
  const [pgnDraft, setPgnDraft] = useState("");
  const pgnInputFocused = useRef(false);
  const [startFen, setStartFen] = useState(START_FEN);
  const [chess, setChess] = useState(() => new Chess());
  const [boardFen, setBoardFen] = useState(START_FEN);
  const [moves, setMoves] = useState<string[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<PuzzleCategory>(
    PuzzleCategory.TACTICS
  );
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>(
    PuzzleDifficulty.INTERMEDIATE
  );
  const [publish, setPublish] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);

  const setupFen = useMemo(
    () => positionToFen(setupPosition, turn),
    [setupPosition, turn]
  );
  const setupOrientation = boardOrientationForTurn(turn);
  const solutionOrientation = boardOrientationForTurn(fenTurn(startFen));
  const stepIndex = STEPS.findIndex((item) => item.id === step);

  useEffect(() => {
    if (!fenInputFocused.current) {
      setFenDraft(setupFen);
    }
  }, [setupFen]);

  useEffect(() => {
    if (!pgnInputFocused.current) {
      setPgnDraft(moves.length > 0 ? pgnMoveText(chess.pgn()) : "");
    }
  }, [chess, moves]);

  useEffect(() => {
    if (!isEdit || !hasValidPuzzleId || !puzzleId || !user?.isMaster) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    getPuzzle(puzzleId)
      .then((puzzle) => {
        if (cancelled) return;
        if (puzzle.masterId !== user.id) {
          setError("You can only change your own puzzles");
          return;
        }
        applyLoadedPuzzle(puzzle);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err.message || "Could not load the puzzle.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEdit, hasValidPuzzleId, puzzleId, user?.id, user?.isMaster]);

  const applyLoadedPuzzle = (puzzle: PuzzleRecord) => {
    const sourceFen = puzzle.fen;
    const turnFromFen = fenTurn(sourceFen);
    const position = fenToPosition(sourceFen);
    const normalizedFen = positionToFen(position, turnFromFen);
    const loaded =
      loadSolutionPgn(puzzle.solution, sourceFen) ??
      loadSolutionPgn(pgnMoveText(puzzle.solution), normalizedFen);
    const history = loaded?.history() ?? [];
    const nextChess = createPuzzleChess(normalizedFen);
    for (const san of history) {
      nextChess.move(san);
    }

    setSetupPosition(position);
    setTurn(turnFromFen);
    setFenDraft(normalizedFen);
    setStartFen(normalizedFen);
    setChess(nextChess);
    setBoardFen(nextChess.fen());
    setMoves(nextChess.history());
    setPgnDraft(nextChess.history().length > 0 ? pgnMoveText(nextChess.pgn()) : "");
    setTitle(puzzle.title);
    setDescription(puzzle.description ?? "");
    setCategory(puzzle.category);
    setDifficulty(puzzle.difficulty);
    setPublish(puzzle.status === PuzzleStatus.PUBLISHED);
    setSavedId(null);
    setStep("setup");
    setSelectedPiece(null);
    setPendingPromotion(null);
    setSelectedSquare(null);
  };

  if (!user?.isMaster) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-8 max-w-md text-center">
          <h1
            className="text-2xl text-[#1F1109] mb-2"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Masters only
          </h1>
          <p className="text-[#5C4631]">
            Only masters can manage puzzles.
          </p>
        </div>
      </div>
    );
  }

  if (isEdit && !hasValidPuzzleId) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-8 max-w-md text-center">
          <h1
            className="text-2xl text-[#1F1109] mb-2"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Puzzle not found
          </h1>
          <p className="text-[#5C4631]">This puzzle id is not valid.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <p className="text-[#5C4631]">Loading puzzle...</p>
      </div>
    );
  }

  if (isEdit && error && !title) {
    return (
      <div className="bg-[#FAF5EB] min-h-screen flex items-center justify-center px-5">
        <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-8 max-w-md text-center">
          <h1
            className="text-2xl text-[#1F1109] mb-2"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Could not load puzzle
          </h1>
          <p className="text-[#5C4631]">{error}</p>
        </div>
      </div>
    );
  }

  const applyFen = (fen: string) => {
    const nextFen = fen.trim();
    if (!isSetupFen(nextFen)) return false;
    setSetupPosition(fenToPosition(nextFen));
    setTurn(fenTurn(nextFen));
    setSelectedPiece(null);
    setError(null);
    return true;
  };

  const handleFenChange = (value: string) => {
    setFenDraft(value);
    applyFen(value);
  };

  const handleSetupSquareClick = (square: string) => {
    if (!selectedPiece) return;
    if (selectedPiece === "erase") {
      setSetupPosition((prev) => {
        const next = { ...prev };
        delete next[square];
        return next;
      });
      return;
    }
    setSetupPosition((prev) => placePiece(prev, square, selectedPiece));
  };

  const handleSetupDrop = ({
    piece,
    sourceSquare,
    targetSquare,
  }: PieceDropHandlerArgs) => {
    if (piece.isSparePiece) {
      if (!targetSquare) return false;
      setSetupPosition((prev) => placePiece(prev, targetSquare, piece.pieceType));
      setSelectedPiece(null);
      return true;
    }

    setSetupPosition((prev) => {
      const boardPiece = prev[sourceSquare];
      if (!boardPiece) return prev;
      const next = { ...prev };
      delete next[sourceSquare];
      if (targetSquare) {
        return placePiece(next, targetSquare, boardPiece.pieceType);
      }
      return next;
    });
    return true;
  };

  const beginSolution = () => {
    const typedFen = fenDraft.trim();
    if (typedFen && !isSetupFen(typedFen) && typedFen !== setupFen) {
      setError("Enter a valid FEN to record the solution.");
      return;
    }
    const fen = setupFen;
    if (!isSetupFen(fen)) {
      setError("Enter a valid FEN to record the solution.");
      return;
    }
    try {
      const nextChess = createPuzzleChess(fen);
      setSetupPosition(fenToPosition(fen));
      setTurn(fenTurn(fen));
      if (fen !== startFen) {
        setStartFen(fen);
        setChess(nextChess);
        setBoardFen(nextChess.fen());
        setMoves([]);
        setPgnDraft("");
        setPendingPromotion(null);
        setSelectedSquare(null);
        setSavedId(null);
      }
      setStep("solution");
      setError(null);
    } catch {
      setError("This position is not a valid chess setup.");
    }
  };

  const replaySolution = (history: string[]) => {
    const nextChess = createPuzzleChess(startFen);
    for (const san of history) {
      nextChess.move(san);
    }
    return nextChess;
  };

  const applyMove = (from: string, to: string, promotion?: PromotionPiece) => {
    const nextChess = replaySolution(chess.history());
    try {
      const move = nextChess.move({ from, to, promotion });
      if (!move) return false;
      setChess(nextChess);
      setBoardFen(nextChess.fen());
      setMoves(nextChess.history());
      setPendingPromotion(null);
      setSelectedSquare(null);
      setError(null);
      return true;
    } catch {
      return false;
    }
  };

  const handleSolutionDrop = ({
    sourceSquare,
    targetSquare,
  }: {
    sourceSquare: string;
    targetSquare: string | null;
  }) => {
    if (!targetSquare) return false;
    const piece = chess.get(sourceSquare as any);
    const isPromotion =
      piece?.type === "p" &&
      ((piece.color === "w" && targetSquare[1] === "8") ||
        (piece.color === "b" && targetSquare[1] === "1"));

    if (isPromotion) {
      const legal = chess
        .moves({ square: sourceSquare as any, verbose: true })
        .some((move) => move.to === targetSquare);
      if (!legal) return false;
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return false;
    }

    return applyMove(sourceSquare, targetSquare);
  };

  const undoMove = () => {
    const history = chess.history();
    history.pop();
    const nextChess = replaySolution(history);
    setChess(nextChess);
    setBoardFen(nextChess.fen());
    setMoves(nextChess.history());
    setPendingPromotion(null);
    setSelectedSquare(null);
  };

  const resetSolution = () => {
    const nextChess = createPuzzleChess(startFen);
    setChess(nextChess);
    setBoardFen(nextChess.fen());
    setMoves([]);
    setPgnDraft("");
    setPendingPromotion(null);
    setSelectedSquare(null);
  };

  const applyPgn = (value: string) => {
    const loaded = loadSolutionPgn(value, startFen);
    if (!loaded) return false;
    setChess(loaded);
    setBoardFen(loaded.fen());
    setMoves(loaded.history());
    setPendingPromotion(null);
    setSelectedSquare(null);
    setError(null);
    return true;
  };

  const handlePgnChange = (value: string) => {
    setPgnDraft(value);
    applyPgn(value);
  };

  const handleSolutionSquareClick = (square: string) => {
    if (!selectedSquare) {
      if (chess.get(square as any)) {
        setSelectedSquare(square);
      }
      return;
    }
    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }
    handleSolutionDrop({ sourceSquare: selectedSquare, targetSquare: square });
  };

  const goPrevious = () => {
    setError(null);
    setPendingPromotion(null);
    if (step === "details") setStep("solution");
    if (step === "solution") setStep("setup");
  };

  const goNext = () => {
    if (step === "setup") {
      beginSolution();
      return;
    }
    if (step === "solution") {
      if (moves.length === 0) {
        setError("Play at least one move to record the solution.");
        return;
      }
      setError(null);
      setPendingPromotion(null);
      setStep("details");
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (moves.length === 0) {
      setError("Play at least one move to record the solution.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title,
        description: description.trim() ? description : isEdit ? "" : undefined,
        fen: startFen,
        solution: formatSolutionPgn(chess, startFen),
        category,
        difficulty,
        status: publish ? PuzzleStatus.PUBLISHED : PuzzleStatus.DRAFT,
      };
      const puzzle =
        isEdit && hasValidPuzzleId && puzzleId
          ? await updatePuzzle(puzzleId, payload)
          : await createPuzzle(payload);
      setSavedId(puzzle.id);
    } catch (err: any) {
      setError(err.message || "Could not save the puzzle.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#FAF5EB] min-h-screen">
      <div className={`${step === "details" ? "max-w-3xl" : "max-w-4xl"} mx-auto px-5 sm:px-8 pt-2 pb-4`}>
        <div className="mb-2">
          <StepProgress step={step} stepIndex={stepIndex} />
        </div>

        {step === "setup" && (
          <ChessboardProvider
            options={{
              id: "puzzle-setup-board",
              position: setupPosition,
              boardOrientation: setupOrientation,
              allowDragOffBoard: true,
              allowDrawingArrows: false,
              onPieceDrop: handleSetupDrop,
              onPieceClick: ({ isSparePiece, piece }) => {
                if (isSparePiece) setSelectedPiece(piece.pieceType);
              },
              onSquareClick: ({ square }) => handleSetupSquareClick(square),
            }}
          >
            <div className="w-full max-w-[min(480px,calc(100vh-300px))]">
              <SparePieceRow
                pieces={setupOrientation === "black" ? WHITE_PIECES : BLACK_PIECES}
                selectedPiece={selectedPiece}
                onSelect={setSelectedPiece}
              />
            </div>
            <div className="mt-2 grid grid-cols-1 lg:grid-cols-[min(480px,calc(100vh-300px))_280px] gap-4 items-start">
              <div className="w-full max-w-[min(480px,calc(100vh-300px))]">
                <div className="w-full aspect-square lg:h-[min(480px,calc(100vh-300px))] lg:w-[min(480px,calc(100vh-300px))]">
                  <Chessboard />
                </div>
                <div className="mt-2">
                  <SparePieceRow
                    pieces={setupOrientation === "black" ? BLACK_PIECES : WHITE_PIECES}
                    selectedPiece={selectedPiece}
                    onSelect={setSelectedPiece}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:h-[min(480px,calc(100vh-300px))]">
                <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-3">
                  <Label htmlFor="puzzle-fen">FEN</Label>
                  <Textarea
                    id="puzzle-fen"
                    value={fenDraft}
                    onChange={(e) => handleFenChange(e.target.value)}
                    onFocus={() => {
                      fenInputFocused.current = true;
                    }}
                    onBlur={() => {
                      fenInputFocused.current = false;
                      if (applyFen(fenDraft)) {
                        const nextFen = fenDraft.trim();
                        setFenDraft(
                          positionToFen(fenToPosition(nextFen), fenTurn(nextFen))
                        );
                        return;
                      }
                      if (fenDraft.trim() !== setupFen) {
                        setError("Enter a valid FEN to update the board.");
                      } else {
                        setFenDraft(setupFen);
                      }
                    }}
                    className={`mt-2 h-[88px] min-h-[88px] max-h-[88px] resize-none overflow-y-auto font-mono text-xs ${createSlotFieldClass}`}
                  />
                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedPiece("erase")}
                      className={`flex-1 px-1.5 py-1 rounded-md border text-xs whitespace-nowrap ${
                        selectedPiece === "erase"
                          ? "border-[#B8893D] bg-[#B8893D]/10"
                          : "border-[#1F1109]/[0.12] bg-white"
                      }`}
                    >
                      Erase
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSetupPosition({});
                        setTurn(setupOrientation === "black" ? "w" : "b");
                        setSelectedPiece(null);
                      }}
                      className="flex-1 px-1.5 py-1 rounded-md border border-[#1F1109]/[0.12] bg-white text-xs whitespace-nowrap"
                    >
                      Clear board
                    </button>
                    <button
                      type="button"
                      onClick={() => setTurn((current) => (current === "w" ? "b" : "w"))}
                      className="flex-1 px-1.5 py-1 rounded-md border border-[#1F1109]/[0.12] bg-white text-xs whitespace-nowrap"
                    >
                      Flip board
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-3 text-sm text-[#5C4631] leading-relaxed lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                  <p className="font-medium text-[#1F1109] mb-2">Set the starting position</p>
                  <p>
                    Drag or click pieces onto the board. Use Erase to remove a
                    piece, Clear board to empty it, or paste a FEN to load a
                    position. Flip board to set the turn: flipped means White
                    to move, unflipped means Black to move.
                  </p>
                </div>
              </div>
            </div>
          </ChessboardProvider>
        )}

        {step === "solution" && (
          <>
          <div className="h-10 w-full max-w-[min(480px,calc(100vh-300px))]" aria-hidden />
          <div className="mt-2 grid grid-cols-1 lg:grid-cols-[min(480px,calc(100vh-300px))_280px] gap-4 items-start">
            <div className="w-full max-w-[min(480px,calc(100vh-300px))]">
              <div className="w-full aspect-square lg:h-[min(480px,calc(100vh-300px))] lg:w-[min(480px,calc(100vh-300px))]">
                <Chessboard
                  options={{
                    id: "puzzle-solution-board",
                    position: boardFen,
                    boardOrientation: solutionOrientation,
                    onPieceDrop: handleSolutionDrop,
                    onSquareClick: ({ square }) =>
                      handleSolutionSquareClick(square),
                    squareStyles: selectedSquare
                      ? {
                          [selectedSquare]: {
                            backgroundColor: "rgba(184, 137, 61, 0.45)",
                          },
                        }
                      : undefined,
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
                        applyMove(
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
              <div className="mt-2 h-10" aria-hidden />
            </div>

            <div className="flex flex-col gap-3 lg:h-[min(480px,calc(100vh-300px))]">
              <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-3">
                <Label htmlFor="puzzle-pgn">PGN</Label>
                <Textarea
                  id="puzzle-pgn"
                  value={pgnDraft}
                  onChange={(e) => handlePgnChange(e.target.value)}
                  onFocus={() => {
                    pgnInputFocused.current = true;
                  }}
                  onBlur={() => {
                    pgnInputFocused.current = false;
                    const loaded = loadSolutionPgn(pgnDraft, startFen);
                    if (loaded) {
                      applyPgn(pgnDraft);
                      setPgnDraft(
                        pgnDraft.trim() ? pgnMoveText(loaded.pgn()) : ""
                      );
                      return;
                    }
                    setError("Enter a valid PGN from this starting position.");
                    setPgnDraft(moves.length > 0 ? pgnMoveText(chess.pgn()) : "");
                  }}
                  placeholder="Play the moves, or paste a PGN."
                  className={`mt-2 h-[72px] min-h-[72px] max-h-[72px] resize-none overflow-y-auto font-mono text-xs ${createSlotFieldClass}`}
                />
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={undoMove}
                    disabled={moves.length === 0}
                    className="px-3 py-1.5 rounded-lg border border-[#1F1109]/[0.12] bg-white text-sm whitespace-nowrap disabled:opacity-50"
                  >
                    Undo move
                  </button>
                  <button
                    type="button"
                    onClick={resetSolution}
                    className="px-3 py-1.5 rounded-lg border border-[#1F1109]/[0.12] bg-white text-sm whitespace-nowrap"
                  >
                    Reset moves
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-3 text-sm text-[#5C4631] leading-relaxed lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                <p className="font-medium text-[#1F1109] mb-2">Record the solution</p>
                <p>
                  Play the solution on the board, or paste a PGN. Use Undo move
                  or Reset moves if you need to change the line.
                </p>
              </div>
            </div>
          </div>
          </>
        )}

        {step === "details" && (
          <form
            id="puzzle-details-form"
            onSubmit={handleSave}
            className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-5 space-y-4"
          >
            <div>
              <Label htmlFor="puzzle-title">Title</Label>
              <Input
                id="puzzle-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`mt-1 ${createSlotFieldClass}`}
                required
              />
            </div>
            <div>
              <Label htmlFor="puzzle-description">Description</Label>
              <Textarea
                id="puzzle-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`mt-1 ${createSlotFieldClass}`}
              />
            </div>
            <div>
              <Label htmlFor="puzzle-category">Category</Label>
              <select
                id="puzzle-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PuzzleCategory)}
                className={`mt-1 ${createSlotSelectClass}`}
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {formatLabel(option)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="puzzle-difficulty">Difficulty</Label>
              <select
                id="puzzle-difficulty"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as PuzzleDifficulty)
                }
                className={`mt-1 ${createSlotSelectClass}`}
              >
                {DIFFICULTY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {formatLabel(option)}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#3D2817]">
              <input
                type="checkbox"
                checked={publish}
                onChange={(e) => setPublish(e.target.checked)}
              />
              Publish now
            </label>

            {savedId && (
              <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800">
                {isEdit ? `Puzzle #${savedId} updated.` : `Puzzle saved as #${savedId}.`}
              </div>
            )}
          </form>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-3">
          <StepNav
            step={step}
            saving={saving}
            saveLabel={isEdit ? "Update puzzle" : "Save puzzle"}
            onPrevious={goPrevious}
            onNext={goNext}
          />
        </div>
      </div>
    </div>
  );
};

export default CreatePuzzle;
