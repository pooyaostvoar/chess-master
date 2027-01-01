import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chessboard } from "react-chessboard";
import { Trash2 } from "lucide-react";
import { PuzzleStatus, type PuzzleRecord } from "@chess-master/schemas";
import { useUser } from "../contexts/UserContext";
import { deletePuzzle, listPuzzles } from "../services/api/puzzles.api";
import {
  listPuzzlesAssignedByMe,
  listPuzzlesAssignedToMe,
} from "../services/api/puzzle-assignments.api";
import { usePageMeta } from "../lib/seo";
import { Pagination } from "../components/Pagination";
import { useUrlQuery } from "../hooks/useUrlQuery";
import {
  PUZZLE_PAGE_SIZE,
  puzzlesQueryParsers,
  type PuzzleTab,
} from "../lib/urlQuery";
import {
  boardOrientationForTurn,
  fenToPosition,
  fenTurn,
} from "../components/puzzles/puzzleBoard";
import { AssignPuzzleDialog } from "../components/puzzles/AssignPuzzleDialog";

const MASTER_TABS: Array<{ id: PuzzleTab; label: string }> = [
  { id: "created", label: "Created" },
  { id: "assigned", label: "Assigned to me" },
  { id: "assigned-by", label: "Assigned by me" },
];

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
  const [assignPuzzle, setAssignPuzzle] = useState<PuzzleRecord | null>(null);

  const isMaster = Boolean(user?.isMaster);
  const activeTab: PuzzleTab = isMaster ? query.tab : "assigned";

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async () => {
      if (activeTab === "created") {
        return listPuzzles({
          page: query.page,
          pageSize: PUZZLE_PAGE_SIZE,
          masterId: user.id,
        });
      }

      const result =
        activeTab === "assigned-by"
          ? await listPuzzlesAssignedByMe({
              page: query.page,
              pageSize: PUZZLE_PAGE_SIZE,
            })
          : await listPuzzlesAssignedToMe({
              page: query.page,
              pageSize: PUZZLE_PAGE_SIZE,
            });

      return {
        items: result.items.map((assignment) => assignment.puzzle),
        total: result.total,
      };
    };

    load()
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
  }, [activeTab, query.page, user?.id, reloadKey]);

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

  const openPuzzle = (puzzle: PuzzleRecord) => {
    if (activeTab === "created") {
      navigate(`/puzzles/update/${puzzle.id}`);
      return;
    }
    navigate(`/puzzles/${puzzle.id}`);
  };

  const emptyMessage =
    activeTab === "created"
      ? "You have not created any puzzles yet."
      : activeTab === "assigned-by"
        ? "You have not assigned any puzzles to someone else yet."
        : "No puzzles have been assigned to you yet.";

  return (
    <div className="bg-[#FAF5EB] min-h-screen">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
        {isMaster && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Puzzle lists"
            >
              {MASTER_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() =>
                      void setQuery(
                        { tab: tab.id, page: 1 },
                        { history: "push" }
                      )
                    }
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      selected
                        ? "bg-[#B8893D] text-[#1F1109] border-[#B8893D]"
                        : "bg-white text-[#3D2817] border-[#1F1109]/[0.12] hover:border-[#1F1109]/25"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => navigate("/puzzles/new")}
              className="px-5 py-2 rounded-lg bg-[#B8893D] text-[#1F1109] text-sm font-medium hover:bg-[#A67B30]"
            >
              New puzzle
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[#6B5640] py-16 text-center">
            Loading puzzles...
          </p>
        ) : error && puzzles.length === 0 ? (
          <p className="text-sm text-[#7A2E2E] py-16 text-center">{error}</p>
        ) : puzzles.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-sm text-[#6B5640] mb-4">{emptyMessage}</p>
            {isMaster && activeTab === "created" && (
              <button
                type="button"
                onClick={() => navigate("/puzzles/new")}
                className="px-5 py-2.5 rounded-lg bg-[#B8893D] text-[#1F1109] font-medium hover:bg-[#A67B30]"
              >
                New puzzle
              </button>
            )}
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
                    onClick={() => openPuzzle(puzzle)}
                    className="w-full text-left"
                  >
                    <PuzzlePreview puzzle={puzzle} />
                  </button>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPuzzle(puzzle)}
                      className="min-w-0 flex-1 text-left text-sm font-medium text-[#1F1109] truncate"
                    >
                      {puzzle.title}
                    </button>
                    {activeTab === "created" && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(puzzle)}
                        disabled={deletingId === puzzle.id}
                        aria-label={`Delete ${puzzle.title}`}
                        className="shrink-0 p-1 rounded text-[#7A2E2E] hover:bg-[#7A2E2E]/[0.08] disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {activeTab === "created" &&
                    puzzle.status === PuzzleStatus.PUBLISHED && (
                      <button
                        type="button"
                        onClick={() => setAssignPuzzle(puzzle)}
                        className="mt-3 w-full px-3 py-2 rounded-lg border border-[#1F1109]/[0.12] text-sm font-medium text-[#1F1109] hover:border-[#B8893D] hover:bg-[#B8893D]/10"
                      >
                        Assign
                      </button>
                    )}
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
      <AssignPuzzleDialog
        puzzle={assignPuzzle}
        open={assignPuzzle != null}
        onOpenChange={(open) => {
          if (!open) setAssignPuzzle(null);
        }}
      />
    </div>
  );
};

export default MyPuzzles;
