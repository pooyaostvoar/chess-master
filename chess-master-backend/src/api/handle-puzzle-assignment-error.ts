import express from "express";
import { puzzleAssignmentErrorSchema } from "@chess-master/schemas";
import { PuzzleNotFoundError } from "../errors/puzzle-errors";
import {
  PuzzleAssignmentExistsError,
  PuzzleAssignmentForbiddenError,
  PuzzleAssignmentNoClassError,
  PuzzleAssignmentNotFoundError,
  PuzzleAssignmentUserNotFoundError,
} from "../errors/puzzle-assignment-errors";

export function handlePuzzleAssignmentError(
  err: unknown,
  res: express.Response,
  next: express.NextFunction
) {
  if (
    err instanceof PuzzleNotFoundError ||
    err instanceof PuzzleAssignmentNotFoundError ||
    err instanceof PuzzleAssignmentUserNotFoundError ||
    err instanceof PuzzleAssignmentForbiddenError ||
    err instanceof PuzzleAssignmentNoClassError ||
    err instanceof PuzzleAssignmentExistsError
  ) {
    return res
      .status(err.statusCode)
      .json(puzzleAssignmentErrorSchema.parse({ message: err.message }));
  }
  return next(err);
}
