import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chessboard } from "react-chessboard";
import { Trash2 } from "lucide-react";
import type { PuzzleRecord } from "@chess-master/schemas";
import { useUser } from "../contexts/UserContext";
import { deletePuzzle, listPuzzles } from "../services/api/puzzles.api";
import { usePageMeta } from "../lib/seo";
import { Pagination } from "../components/Pagination";
import { useUrlQuery } from "../hooks/useUrlQuery";
import { PUZZLE_PAGE_SIZE, puzzlesQueryParsers } from "../lib/urlQuery";
import {
  boardOrientationForTurn,
  fenToPosition,
  fenTurn,
} from "../components/puzzles/puzzleBoard";

function PuzzlePreview({ puzzle }: { puzzle: PuzzleRecord }) {
  return (
    <div className="aspect-square w-full pointer-events-none">
      <Chessboard
        options={{
          id: `puzzle-preview-${puzzle.id}`,
          position: fenToPosition(puzzle.fen),
          boardOrientation: boardOrientationForTurn(fenTurn(puzzle.fen)),
          allowDragging: false,
          allowDrawingArrows: false,
          showAnimations: false,
          showNotation: false,
        }}
      />
    </div>
  );
}

const MyPuzzles: React.FC = () => {
  usePageMeta({ title: "My puzzles", robots: "noindex" });
  const { user } = useUser();
  const navigate = useNavigate();
  const [query, setQuery] = useUrlQuery(puzzlesQueryParsers);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [puzzles, setPuzzles] = useState<PuzzleRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user?.isMaster || !user.id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    listPuzzles({
      page: query.page,
      pageSize: PUZZLE_PAGE_SIZE,
      masterId: user.id,
    })
      .then((result) => {
        if (cancelled) return;
        setPuzzles(result.items);
        setTotal(result.total);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err.message || "Could not load your puzzles.");
          setPuzzles([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query.page, user?.id, user?.isMaster, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(total / PUZZLE_PAGE_SIZE));

  useEffect(() => {
    if (loading || query.page <= totalPages) return;
    void setQuery({ page: totalPages }, { history: "replace" });
  }, [loading, query.page, totalPages, setQuery]);

  const handleDelete = async (puzzle: PuzzleRecord) => {
    if (!window.confirm(`Delete "${puzzle.title}"?`)) return;
    setDeletingId(puzzle.id);
    setError(null);
    try {
      await deletePuzzle(puzzle.id);
      setReloadKey((current) => current + 1);
    } catch (err: any) {
      setError(err.message || "Could not delete the puzzle.");
    } finally {
      setDeletingId(null);
    }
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
          <p className="text-[#5C4631]">Only masters can manage puzzles.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF5EB] min-h-screen">
      <div className="bg-[#F4ECDD] border-b border-[#1F1109]/[0.08]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1
            className="text-2xl sm:text-3xl font-medium text-[#1F1109] leading-[1.1] tracking-[-0.01em]"
            style={{ fontFamily: "Georgia, 'Playfair Display', serif" }}
          >
            My puzzles
          </h1>
          <button
            type="button"
            onClick={() => navigate("/puzzles/new")}
            className="self-start sm:self-auto px-5 py-2.5 rounded-lg bg-[#B8893D] text-[#1F1109] font-medium hover:bg-[#A67B30]"
          >
            New puzzle
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
        {loading ? (
          <p className="text-sm text-[#6B5640] py-16 text-center">
            Loading puzzles...
          </p>
        ) : error && puzzles.length === 0 ? (
          <p className="text-sm text-[#7A2E2E] py-16 text-center">{error}</p>
        ) : puzzles.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-sm text-[#6B5640] mb-4">
              You have not created any puzzles yet.
            </p>
            <button
              type="button"
              onClick={() => navigate("/puzzles/new")}
              className="px-5 py-2.5 rounded-lg bg-[#B8893D] text-[#1F1109] font-medium hover:bg-[#A67B30]"
            >
              New puzzle
            </button>
          </div>
        ) : (
          <>
            {error && (
              <p className="mb-4 text-sm text-[#7A2E2E]">{error}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {puzzles.map((puzzle) => (
                <div
                  key={puzzle.id}
                  className="bg-white border border-[#1F1109]/[0.12] rounded-xl p-3 transition-all hover:border-[#1F1109]/25 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/puzzles/update/${puzzle.id}`)}
                    className="w-full text-left"
                  >
                    <PuzzlePreview puzzle={puzzle} />
                  </button>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/puzzles/update/${puzzle.id}`)}
                      className="min-w-0 flex-1 text-left text-sm font-medium text-[#1F1109] truncate"
                    >
                      {puzzle.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(puzzle)}
                      disabled={deletingId === puzzle.id}
                      aria-label={`Delete ${puzzle.title}`}
                      className="shrink-0 p-1 rounded text-[#7A2E2E] hover:bg-[#7A2E2E]/[0.08] disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              className="mt-10"
              page={query.page}
              pageSize={PUZZLE_PAGE_SIZE}
              totalItems={total}
              onPageChange={(page) => void setQuery({ page }, { history: "push" })}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default MyPuzzles;
