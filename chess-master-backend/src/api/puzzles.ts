import express from "express";
import {
  puzzleCreateSchema,
  puzzleDeletedSchema,
  puzzleIdParamSchema,
  puzzleListQuerySchema,
  puzzleListSchema,
  puzzleSchema,
  puzzleUpdateSchema,
  type PuzzleCreate,
  type PuzzleListQuery,
  type PuzzleUpdate,
} from "@chess-master/schemas";
import { User } from "../database/entity/user";
import { parseRequest } from "../middleware/parse-request";
import { isAuthenticated } from "../middleware/passport";
import {
  createPuzzleForMaster,
  deleteOwnPuzzle,
  getPuzzleById,
  listPuzzles,
  updateOwnPuzzle,
} from "../services/puzzle.service";
import { handlePuzzleError } from "./handle-puzzle-error";

export const puzzlesRouter = express.Router();

puzzlesRouter.get(
  "/",
  parseRequest({ queryParser: puzzleListQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.query as unknown as PuzzleListQuery;
      const result = await listPuzzles(query);
      res.json(puzzleListSchema.parse(result));
    } catch (err) {
      handlePuzzleError(err, res, next);
    }
  }
);

puzzlesRouter.get(
  "/:id",
  parseRequest({ paramParser: puzzleIdParamSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const viewerId = req.user instanceof User ? req.user.id : undefined;
      const puzzle = await getPuzzleById(id, viewerId);
      res.json(puzzleSchema.parse(puzzle));
    } catch (err) {
      handlePuzzleError(err, res, next);
    }
  }
);

puzzlesRouter.post(
  "/",
  isAuthenticated,
  parseRequest({ bodyParser: puzzleCreateSchema }),
  async (req, res, next) => {
    try {
      const body = req.body as PuzzleCreate;
      const user = req.user as User;
      const puzzle = await createPuzzleForMaster(user.id, body);
      res.status(201).json(puzzleSchema.parse(puzzle));
    } catch (err) {
      handlePuzzleError(err, res, next);
    }
  }
);

puzzlesRouter.patch(
  "/:id",
  isAuthenticated,
  parseRequest({
    paramParser: puzzleIdParamSchema,
    bodyParser: puzzleUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const body = req.body as PuzzleUpdate;
      const user = req.user as User;
      const puzzle = await updateOwnPuzzle({
        puzzleId: id,
        masterId: user.id,
        data: body,
      });
      res.json(puzzleSchema.parse(puzzle));
    } catch (err) {
      handlePuzzleError(err, res, next);
    }
  }
);

puzzlesRouter.delete(
  "/:id",
  isAuthenticated,
  parseRequest({ paramParser: puzzleIdParamSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const user = req.user as User;
      await deleteOwnPuzzle({ puzzleId: id, masterId: user.id });
      res.json(puzzleDeletedSchema.parse({ message: "Puzzle deleted" }));
    } catch (err) {
      handlePuzzleError(err, res, next);
    }
  }
);
