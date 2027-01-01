import {
  puzzleAssignmentListSchema,
  puzzleAssignmentSchema,
  masterStudentListSchema,
  type PuzzleAssignmentList,
  type PuzzleAssignmentRecord,
  type MasterStudentList,
} from "@chess-master/schemas";
import { apiClient, handleApiError } from "./client";

function puzzleAssignmentApiError(error: any): string {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  return handleApiError(error);
}

async function listAssignments(
  path: string,
  params: { page?: number; pageSize?: number }
): Promise<PuzzleAssignmentList> {
  try {
    const search = new URLSearchParams();
    search.set("page", String(params.page ?? 1));
    search.set("pageSize", String(params.pageSize ?? 9));
    const res = await apiClient.get(`${path}?${search.toString()}`);
    return puzzleAssignmentListSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleAssignmentApiError(error));
  }
}

export async function listPuzzlesAssignedToMe(params: {
  page?: number;
  pageSize?: number;
}): Promise<PuzzleAssignmentList> {
  return listAssignments("/puzzle-assignments/assigned-to-me", params);
}

export async function listPuzzlesAssignedByMe(params: {
  page?: number;
  pageSize?: number;
}): Promise<PuzzleAssignmentList> {
  return listAssignments("/puzzle-assignments/assigned-by-me", params);
}

export async function listMasterStudents(
  q?: string
): Promise<MasterStudentList> {
  try {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    const suffix = search.toString() ? `?${search.toString()}` : "";
    const res = await apiClient.get(`/users/students${suffix}`);
    return masterStudentListSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleAssignmentApiError(error));
  }
}

export async function assignPuzzleToUser(
  puzzleId: number,
  userId: number
): Promise<PuzzleAssignmentRecord> {
  try {
    const res = await apiClient.post("/puzzle-assignments", { puzzleId, userId });
    return puzzleAssignmentSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleAssignmentApiError(error));
  }
}
