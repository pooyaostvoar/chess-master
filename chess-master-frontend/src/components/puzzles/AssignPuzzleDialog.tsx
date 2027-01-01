import React, { useEffect, useMemo, useState } from "react";
import type { MasterStudent, PuzzleRecord } from "@chess-master/schemas";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  assignPuzzleToUser,
  listMasterStudents,
} from "../../services/api/puzzle-assignments.api";

const INITIAL_STUDENT_LIST_SIZE = 10;

function studentLabel(student: MasterStudent) {
  const fullName = [student.name, student.lastname]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || student.username;
}

export function AssignPuzzleDialog({
  puzzle,
  open,
  onOpenChange,
}: {
  puzzle: PuzzleRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [students, setStudents] = useState<MasterStudent[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setQuery("");
    setError(null);
    setSuccess(null);
    setLoading(true);
    listMasterStudents()
      .then((result) => {
        if (!cancelled) setStudents(result.items);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setStudents([]);
          setError(err.message || "Could not load students.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return students.slice(0, INITIAL_STUDENT_LIST_SIZE);
    return students.filter((student) => {
      const haystack = [
        student.username,
        student.name ?? "",
        student.lastname ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, students]);

  const handleAssign = async (student: MasterStudent) => {
    if (!puzzle) return;
    setAssigningId(student.id);
    setError(null);
    setSuccess(null);
    try {
      await assignPuzzleToUser(puzzle.id, student.id);
      setSuccess(`Assigned to ${studentLabel(student)}.`);
    } catch (err: any) {
      setError(err.message || "Could not assign the puzzle.");
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#FAF5EB] border-[#1F1109]/[0.12] sm:max-w-md">
        <DialogHeader>
          <DialogTitle
            className="text-[#1F1109]"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Assign puzzle
          </DialogTitle>
          <DialogDescription className="text-[#5C4631]">
            {puzzle
              ? `Search your students and assign "${puzzle.title}".`
              : "Search your students and assign this puzzle."}
          </DialogDescription>
        </DialogHeader>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search students"
          className="w-full bg-white border border-[#1F1109]/[0.18] rounded-lg px-3.5 py-2.5 text-sm text-[#1F1109] outline-none focus:border-[#B8893D]"
        />

        {error && <p className="text-sm text-[#7A2E2E]">{error}</p>}
        {success && <p className="text-sm text-[#2F6B3A]">{success}</p>}

        <div className="max-h-72 overflow-y-auto rounded-lg border border-[#1F1109]/[0.12] bg-white">
          {loading ? (
            <p className="px-4 py-6 text-sm text-[#6B5640] text-center">
              Loading students...
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-4 py-6 text-sm text-[#6B5640] text-center">
              {students.length === 0
                ? "No students have had a session with you yet."
                : "No students match that search."}
            </p>
          ) : (
            <ul>
              {filtered.map((student) => (
                <li
                  key={student.id}
                  className="flex items-center gap-3 px-4 py-3 border-b border-[#1F1109]/[0.08] last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#1F1109] truncate">
                      {studentLabel(student)}
                    </p>
                    {studentLabel(student) !== student.username && (
                      <p className="text-xs text-[#6B5640] truncate">
                        {student.username}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleAssign(student)}
                    disabled={assigningId === student.id}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#B8893D] text-[#1F1109] text-sm font-medium hover:bg-[#A67B30] disabled:opacity-50"
                  >
                    {assigningId === student.id ? "Assigning..." : "Assign"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
