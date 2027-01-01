import { z } from "zod";

const optionalQueryValue = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : value;

export enum PuzzleCategory {
  OPENING = "OPENING",
  MIDDLEGAME = "MIDDLEGAME",
  ENDGAME = "ENDGAME",
  TACTICS = "TACTICS",
  STRATEGY = "STRATEGY",
  DEFENSE = "DEFENSE",
  CHECKMATE = "CHECKMATE",
  PAWN_STRUCTURE = "PAWN_STRUCTURE",
  CALCULATION = "CALCULATION",
  STUDY = "STUDY",
}

export enum PuzzleDifficulty {
  BEGINNER = "BEGINNER",
  INTERMEDIATE = "INTERMEDIATE",
  ADVANCED = "ADVANCED",
  EXPERT = "EXPERT",
}

export enum PuzzleStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

const fenRegex =
  /^([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s[wb]\s(-|[KQkq]+)\s(-|[a-h][36])\s\d+\s\d+$/;

export const puzzleCategorySchema = z.nativeEnum(PuzzleCategory);
export const puzzleDifficultySchema = z.nativeEnum(PuzzleDifficulty);
export const puzzleStatusSchema = z.nativeEnum(PuzzleStatus);

export const puzzleFenSchema = z
  .string()
  .trim()
  .min(1, "FEN is required")
  .regex(fenRegex, "Invalid FEN");

export const puzzleCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(5000).nullish(),
  fen: puzzleFenSchema,
  solution: z.string().trim().min(1, "Solution is required").max(20000),
  category: puzzleCategorySchema,
  difficulty: puzzleDifficultySchema,
  status: puzzleStatusSchema.optional(),
});

export const puzzleUpdateSchema = puzzleCreateSchema
  .partial()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.description !== undefined ||
      value.fen !== undefined ||
      value.solution !== undefined ||
      value.category !== undefined ||
      value.difficulty !== undefined ||
      value.status !== undefined,
    { message: "At least one field to update is required" }
  );

export const puzzleIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const puzzleListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  masterId: z.preprocess(
    optionalQueryValue,
    z.coerce.number().int().positive().optional()
  ),
  category: z.preprocess(optionalQueryValue, puzzleCategorySchema.optional()),
  difficulty: z.preprocess(
    optionalQueryValue,
    puzzleDifficultySchema.optional()
  ),
});

export const puzzleSchema = z.object({
  id: z.number().int().positive(),
  masterId: z.number().int().positive(),
  title: z.string(),
  description: z.string().nullish(),
  fen: z.string(),
  solution: z.string(),
  category: puzzleCategorySchema,
  difficulty: puzzleDifficultySchema,
  status: puzzleStatusSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const puzzleListSchema = z.object({
  items: z.array(puzzleSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});

export const puzzleDeletedSchema = z.object({
  message: z.literal("Puzzle deleted"),
});

export const puzzleErrorSchema = z.object({
  message: z.string(),
  errors: z
    .object({
      formErrors: z.array(z.string()),
      fieldErrors: z.record(z.string(), z.array(z.string())),
    })
    .optional(),
});

export type PuzzleCreate = z.infer<typeof puzzleCreateSchema>;
export type PuzzleUpdate = z.infer<typeof puzzleUpdateSchema>;
export type PuzzleListQuery = z.infer<typeof puzzleListQuerySchema>;
export type PuzzleRecord = z.infer<typeof puzzleSchema>;
export type PuzzleList = z.infer<typeof puzzleListSchema>;
