import {
  puzzleDeletedSchema,
  puzzleListSchema,
  puzzleSchema,
  type PuzzleCreate,
  type PuzzleList,
  type PuzzleRecord,
  type PuzzleUpdate,
} from "@chess-master/schemas";
import { apiClient, handleApiError } from "./client";

function puzzleApiError(error: any): string {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  return handleApiError(error);
}

export async function createPuzzle(payload: PuzzleCreate): Promise<PuzzleRecord> {
  try {
    const res = await apiClient.post("/puzzles", payload);
    return puzzleSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleApiError(error));
  }
}

export async function listPuzzles(params: {
  page?: number;
  pageSize?: number;
  masterId?: number;
}): Promise<PuzzleList> {
  try {
    const search = new URLSearchParams();
    search.set("page", String(params.page ?? 1));
    search.set("pageSize", String(params.pageSize ?? 9));
    if (params.masterId) search.set("masterId", String(params.masterId));
    const res = await apiClient.get(`/puzzles?${search.toString()}`);
    return puzzleListSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleApiError(error));
  }
}

export async function getPuzzle(id: number): Promise<PuzzleRecord> {
  try {
    const res = await apiClient.get(`/puzzles/${id}`);
    return puzzleSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleApiError(error));
  }
}

export async function updatePuzzle(
  id: number,
  payload: PuzzleUpdate
): Promise<PuzzleRecord> {
  try {
    const res = await apiClient.patch(`/puzzles/${id}`, payload);
    return puzzleSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleApiError(error));
  }
}

export async function deletePuzzle(id: number): Promise<void> {
  try {
    const res = await apiClient.delete(`/puzzles/${id}`);
    puzzleDeletedSchema.parse(res.data);
  } catch (error: any) {
    throw new Error(puzzleApiError(error));
  }
}
