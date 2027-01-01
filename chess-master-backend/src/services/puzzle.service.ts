import {
  PuzzleCategory,
  PuzzleDifficulty,
  PuzzleStatus,
  puzzleListSchema,
  puzzleSchema,
  type PuzzleCreate,
  type PuzzleUpdate,
} from "@chess-master/schemas";
import { Chess } from "chess.js";
import { AppDataSource } from "../database/datasource";
import { Puzzle } from "../database/entity/puzzle";
import { UserStatus } from "../database/entity/types";
import { User } from "../database/entity/user";
import { canViewUser } from "./user.service";
import {
  InvalidPuzzleFenError,
  InvalidPuzzleSolutionError,
  PuzzleForbiddenError,
  PuzzleNotFoundError,
  PuzzleNotMasterError,
} from "../errors/puzzle-errors";

function createPuzzleChess(fen: string) {
  return new Chess(fen, { skipValidation: true });
}

function pgnMoveText(pgn: string) {
  return pgn.replace(/\[.*?\]\s*/g, "").trim();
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

function assertValidFen(fen: string) {
  try {
    createPuzzleChess(fen);
  } catch {
    throw new InvalidPuzzleFenError();
  }
}

function assertValidSolution(fen: string, solution: string) {
  try {
    const chess = createPuzzleChess(fen);
    playPgnMoves(chess, solution);
  } catch {
    throw new InvalidPuzzleSolutionError();
  }
}

async function findPuzzle(id: number) {
  const puzzle = await AppDataSource.getRepository(Puzzle).findOne({
    where: { id },
    relations: { master: true },
  });
  if (!puzzle) {
    throw new PuzzleNotFoundError();
  }
  return puzzle;
}

async function assertMaster(userId: number) {
  const user = await AppDataSource.getRepository(User).findOne({
    where: { id: userId },
    select: { id: true, isMaster: true, status: true },
  });
  if (!user || !user.isMaster || user.status !== UserStatus.Active) {
    throw new PuzzleNotMasterError();
  }
  return user;
}

function canViewPuzzle(puzzle: Puzzle, viewerId?: number) {
  if (!canViewUser(puzzle.master, viewerId)) {
    return false;
  }
  if (puzzle.status === PuzzleStatus.PUBLISHED) {
    return true;
  }
  return viewerId != null && viewerId === puzzle.masterId;
}

export async function listPuzzles(params: {
  page: number;
  pageSize: number;
  masterId?: number;
  category?: PuzzleCategory;
  difficulty?: PuzzleDifficulty;
}) {
  const { page, pageSize, ...where } = params;
  const [puzzles, total] = await AppDataSource.getRepository(Puzzle).findAndCount({
    where,
    order: { createdAt: "DESC", id: "DESC" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return puzzleListSchema.parse({
    items: puzzles,
    total,
    page,
    pageSize,
  });
}

export async function getPuzzleById(id: number, viewerId?: number) {
  const puzzle = await findPuzzle(id);
  if (
    puzzle.master.status !== UserStatus.Active ||
    !puzzle.master.isMaster ||
    !canViewPuzzle(puzzle, viewerId)
  ) {
    throw new PuzzleNotFoundError();
  }
  return puzzleSchema.parse(puzzle);
}

export async function createPuzzleForMaster(
  masterId: number,
  data: PuzzleCreate
) {
  await assertMaster(masterId);
  assertValidFen(data.fen);
  assertValidSolution(data.fen, data.solution);

  const repo = AppDataSource.getRepository(Puzzle);
  const saved = await repo.save(
    repo.create({
      master: { id: masterId } as User,
      masterId,
      title: data.title,
      description: data.description ?? null,
      fen: data.fen,
      solution: data.solution,
      category: data.category,
      difficulty: data.difficulty,
      status: data.status ?? PuzzleStatus.DRAFT,
    })
  );

  return puzzleSchema.parse(await findPuzzle(saved.id));
}

export async function updateOwnPuzzle(params: {
  puzzleId: number;
  masterId: number;
  data: PuzzleUpdate;
}) {
  const puzzle = await findPuzzle(params.puzzleId);
  if (puzzle.masterId !== params.masterId) {
    throw new PuzzleForbiddenError();
  }

  const updates = Object.fromEntries(
    Object.entries(params.data).filter(([, value]) => value !== undefined)
  );
  Object.assign(puzzle, updates);

  assertValidFen(puzzle.fen);
  assertValidSolution(puzzle.fen, puzzle.solution);

  await AppDataSource.getRepository(Puzzle).save(puzzle);
  return puzzleSchema.parse(await findPuzzle(puzzle.id));
}

export async function deleteOwnPuzzle(params: {
  puzzleId: number;
  masterId: number;
}) {
  const puzzle = await findPuzzle(params.puzzleId);
  if (puzzle.masterId !== params.masterId) {
    throw new PuzzleForbiddenError();
  }

  await AppDataSource.getRepository(Puzzle).delete({ id: puzzle.id });
  return true;
}
