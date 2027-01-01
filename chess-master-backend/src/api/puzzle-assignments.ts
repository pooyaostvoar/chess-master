import express from "express";
import {
  puzzleAssignmentCreateSchema,
  puzzleAssignmentDeletedSchema,
  puzzleAssignmentIdParamSchema,
  puzzleAssignmentListQuerySchema,
  puzzleAssignmentListSchema,
  puzzleAssignmentSchema,
  type PuzzleAssignmentCreate,
  type PuzzleAssignmentListQuery,
} from "@chess-master/schemas";
import { User } from "../database/entity/user";
import { parseRequest } from "../middleware/parse-request";
import { isAuthenticated } from "../middleware/passport";
import {
  createPuzzleAssignment,
  deletePuzzleAssignment,
  getPuzzleAssignmentById,
  listPuzzleAssignments,
} from "../services/puzzle-assignment.service";
import { handlePuzzleAssignmentError } from "./handle-puzzle-assignment-error";

export const puzzleAssignmentsRouter = express.Router();

puzzleAssignmentsRouter.use(isAuthenticated);

puzzleAssignmentsRouter.get(
  "/assigned-to-me",
  parseRequest({ queryParser: puzzleAssignmentListQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.query as unknown as PuzzleAssignmentListQuery;
      const user = req.user as User;
      const result = await listPuzzleAssignments({
        page: query.page,
        pageSize: query.pageSize,
        assigneeId: user.id,
        assignedById: query.assignedById,
        puzzleIds: query.puzzleIds,
      });
      res.json(puzzleAssignmentListSchema.parse(result));
    } catch (err) {
      handlePuzzleAssignmentError(err, res, next);
    }
  }
);

puzzleAssignmentsRouter.get(
  "/assigned-by-me",
  parseRequest({ queryParser: puzzleAssignmentListQuerySchema }),
  async (req, res, next) => {
    try {
      const query = req.query as unknown as PuzzleAssignmentListQuery;
      const user = req.user as User;
      const result = await listPuzzleAssignments({
        page: query.page,
        pageSize: query.pageSize,
        assignedById: user.id,
        excludeAssigneeId: user.id,
        puzzleIds: query.puzzleIds,
      });
      res.json(puzzleAssignmentListSchema.parse(result));
    } catch (err) {
      handlePuzzleAssignmentError(err, res, next);
    }
  }
);

puzzleAssignmentsRouter.get(
  "/:id",
  parseRequest({ paramParser: puzzleAssignmentIdParamSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const user = req.user as User;
      const assignment = await getPuzzleAssignmentById(id, user.id);
      res.json(puzzleAssignmentSchema.parse(assignment));
    } catch (err) {
      handlePuzzleAssignmentError(err, res, next);
    }
  }
);

puzzleAssignmentsRouter.post(
  "/",
  parseRequest({ bodyParser: puzzleAssignmentCreateSchema }),
  async (req, res, next) => {
    try {
      const body = req.body as PuzzleAssignmentCreate;
      const user = req.user as User;
      const assignment = await createPuzzleAssignment({
        actorId: user.id,
        puzzleId: body.puzzleId,
        userId: body.userId,
      });
      res.status(201).json(puzzleAssignmentSchema.parse(assignment));
    } catch (err) {
      handlePuzzleAssignmentError(err, res, next);
    }
  }
);

puzzleAssignmentsRouter.delete(
  "/:id",
  parseRequest({ paramParser: puzzleAssignmentIdParamSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const user = req.user as User;
      await deletePuzzleAssignment(id, user.id);
      res.json(
        puzzleAssignmentDeletedSchema.parse({
          message: "Puzzle assignment deleted",
        })
      );
    } catch (err) {
      handlePuzzleAssignmentError(err, res, next);
    }
  }
);
