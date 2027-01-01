import express from "express";
import { puzzleErrorSchema } from "@chess-master/schemas";
import {
  InvalidPuzzleFenError,
  InvalidPuzzleSolutionError,
  PuzzleForbiddenError,
  PuzzleNotFoundError,
  PuzzleNotMasterError,
} from "../errors/puzzle-errors";

export function handlePuzzleError(
  err: unknown,
  res: express.Response,
  next: express.NextFunction
) {
  if (err instanceof PuzzleNotFoundError) {
    return res
      .status(err.statusCode)
      .json(puzzleErrorSchema.parse({ message: err.message }));
  }
  if (err instanceof PuzzleForbiddenError) {
    return res
      .status(err.statusCode)
      .json(puzzleErrorSchema.parse({ message: err.message }));
  }
  if (err instanceof PuzzleNotMasterError) {
    return res
      .status(err.statusCode)
      .json(puzzleErrorSchema.parse({ message: err.message }));
  }
  if (err instanceof InvalidPuzzleFenError) {
    return res
      .status(err.statusCode)
      .json(puzzleErrorSchema.parse({ message: err.message }));
  }
  if (err instanceof InvalidPuzzleSolutionError) {
    return res
      .status(err.statusCode)
      .json(puzzleErrorSchema.parse({ message: err.message }));
  }
  return next(err);
}
