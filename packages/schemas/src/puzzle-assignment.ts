import { z } from "zod";
import { puzzleSchema } from "./puzzle";

const optionalQueryValue = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : value;

const optionalIdQuery = z.preprocess(
  optionalQueryValue,
  z.coerce.number().int().positive().optional()
);

const optionalIdListQuery = z.preprocess((value) => {
  if (value === "" || value === undefined || value === null) {
    return undefined;
  }
  const raw = Array.isArray(value) ? value : [value];
  const ids = raw.flatMap((item) =>
    String(item)
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
  );
  return ids.length > 0 ? ids : undefined;
}, z.array(z.coerce.number().int().positive()).max(100).optional());

export const puzzleAssignmentCreateSchema = z.object({
  puzzleId: z.number().int().positive(),
  userId: z.number().int().positive().optional(),
});

export const puzzleAssignmentIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const puzzleAssignmentListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  assignedById: optionalIdQuery,
  puzzleIds: optionalIdListQuery,
});

export const puzzleAssignmentSchema = z.object({
  id: z.number().int().positive(),
  puzzleId: z.number().int().positive(),
  assigneeId: z.number().int().positive(),
  assignedById: z.number().int().positive(),
  puzzle: puzzleSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const puzzleAssignmentListSchema = z.object({
  items: z.array(puzzleAssignmentSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});

export const puzzleAssignmentDeletedSchema = z.object({
  message: z.literal("Puzzle assignment deleted"),
});

export const puzzleAssignmentErrorSchema = z.object({
  message: z.string(),
  errors: z
    .object({
      formErrors: z.array(z.string()),
      fieldErrors: z.record(z.string(), z.array(z.string())),
    })
    .optional(),
});

export type PuzzleAssignmentCreate = z.infer<typeof puzzleAssignmentCreateSchema>;
export type PuzzleAssignmentListQuery = z.infer<
  typeof puzzleAssignmentListQuerySchema
>;
export type PuzzleAssignmentRecord = z.infer<typeof puzzleAssignmentSchema>;
export type PuzzleAssignmentList = z.infer<typeof puzzleAssignmentListSchema>;
