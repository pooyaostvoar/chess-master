import {
  PuzzleStatus,
  puzzleAssignmentListSchema,
  puzzleAssignmentSchema,
  puzzleSchema,
} from "@chess-master/schemas";
import { AppDataSource } from "../database/datasource";
import { Puzzle } from "../database/entity/puzzle";
import { PuzzleAssignment } from "../database/entity/puzzle-assignment";
import { ScheduleSlot } from "../database/entity/schedule-slots";
import { UserStatus } from "../database/entity/types";
import { User } from "../database/entity/user";
import { PuzzleNotFoundError } from "../errors/puzzle-errors";
import {
  PuzzleAssignmentExistsError,
  PuzzleAssignmentForbiddenError,
  PuzzleAssignmentNoClassError,
  PuzzleAssignmentNotFoundError,
  PuzzleAssignmentUserNotFoundError,
} from "../errors/puzzle-assignment-errors";
import { canViewUser } from "./user.service";

function canViewPuzzle(puzzle: Puzzle, viewerId?: number) {
  if (!canViewUser(puzzle.master, viewerId)) {
    return false;
  }
  if (puzzle.status === PuzzleStatus.PUBLISHED) {
    return true;
  }
  return viewerId != null && viewerId === puzzle.masterId;
}

async function findPuzzleForAssignment(puzzleId: number, viewerId: number) {
  const puzzle = await AppDataSource.getRepository(Puzzle).findOne({
    where: { id: puzzleId },
    relations: { master: true },
  });
  if (
    !puzzle ||
    puzzle.master.status !== UserStatus.Active ||
    !puzzle.master.isMaster ||
    !canViewPuzzle(puzzle, viewerId)
  ) {
    throw new PuzzleNotFoundError();
  }
  return puzzle;
}

async function findActiveUser(userId: number) {
  const user = await AppDataSource.getRepository(User).findOne({
    where: { id: userId },
    select: { id: true, status: true },
  });
  if (!user || user.status !== UserStatus.Active) {
    throw new PuzzleAssignmentUserNotFoundError();
  }
  return user;
}

async function hadClassTogether(firstUserId: number, secondUserId: number) {
  const event = await AppDataSource.getRepository(ScheduleSlot)
    .createQueryBuilder("slot")
    .where(
      `(
        (slot."masterId" = :firstUserId AND slot."reservedById" = :secondUserId)
        OR
        (slot."masterId" = :secondUserId AND slot."reservedById" = :firstUserId)
      )`,
      { firstUserId, secondUserId }
    )
    .getOne();
  return Boolean(event);
}

function serializeAssignment(assignment: PuzzleAssignment) {
  return puzzleAssignmentSchema.parse({
    id: assignment.id,
    puzzleId: assignment.puzzleId,
    assigneeId: assignment.assigneeId,
    assignedById: assignment.assignedById,
    puzzle: puzzleSchema.parse(assignment.puzzle),
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
  });
}

async function findAssignment(id: number) {
  const assignment = await AppDataSource.getRepository(PuzzleAssignment).findOne({
    where: { id },
    relations: { puzzle: { master: true } },
  });
  if (!assignment) {
    throw new PuzzleAssignmentNotFoundError();
  }
  return assignment;
}

export async function createPuzzleAssignment(params: {
  actorId: number;
  puzzleId: number;
  userId?: number;
}) {
  const assigneeId = params.userId ?? params.actorId;
  const puzzle = await findPuzzleForAssignment(params.puzzleId, params.actorId);
  await findActiveUser(assigneeId);

  if (assigneeId !== params.actorId) {
    if (puzzle.status !== PuzzleStatus.PUBLISHED) {
      throw new PuzzleNotFoundError();
    }
    const sharedClass = await hadClassTogether(params.actorId, assigneeId);
    if (!sharedClass) {
      throw new PuzzleAssignmentNoClassError();
    }
  }

  const repo = AppDataSource.getRepository(PuzzleAssignment);
  const existing = await repo.findOne({
    where: { puzzleId: puzzle.id, assigneeId },
  });
  if (existing) {
    throw new PuzzleAssignmentExistsError();
  }

  const saved = await repo.save(
    repo.create({
      puzzleId: puzzle.id,
      assigneeId,
      assignedById: params.actorId,
    })
  );

  return serializeAssignment(await findAssignment(saved.id));
}

export async function listPuzzleAssignments(params: {
  page: number;
  pageSize: number;
  assigneeId?: number;
  assignedById?: number;
  excludeAssigneeId?: number;
  puzzleIds?: number[];
}) {
  const query = AppDataSource.getRepository(PuzzleAssignment)
    .createQueryBuilder("assignment")
    .leftJoinAndSelect("assignment.puzzle", "puzzle")
    .orderBy("assignment.createdAt", "DESC")
    .addOrderBy("assignment.id", "DESC")
    .skip((params.page - 1) * params.pageSize)
    .take(params.pageSize);

  if (params.assigneeId) {
    query.andWhere("assignment.assigneeId = :assigneeId", {
      assigneeId: params.assigneeId,
    });
  }
  if (params.assignedById) {
    query.andWhere("assignment.assignedById = :assignedById", {
      assignedById: params.assignedById,
    });
  }
  if (params.excludeAssigneeId) {
    query.andWhere("assignment.assigneeId != :excludeAssigneeId", {
      excludeAssigneeId: params.excludeAssigneeId,
    });
  }
  if (params.puzzleIds?.length) {
    query.andWhere("assignment.puzzleId IN (:...puzzleIds)", {
      puzzleIds: params.puzzleIds,
    });
  }

  const [items, total] = await query.getManyAndCount();

  return puzzleAssignmentListSchema.parse({
    items: items.map(serializeAssignment),
    total,
    page: params.page,
    pageSize: params.pageSize,
  });
}

export async function getPuzzleAssignmentById(id: number, actorId: number) {
  const assignment = await findAssignment(id);
  if (assignment.assigneeId !== actorId && assignment.assignedById !== actorId) {
    throw new PuzzleAssignmentNotFoundError();
  }
  return serializeAssignment(assignment);
}

export async function deletePuzzleAssignment(id: number, actorId: number) {
  const assignment = await findAssignment(id);
  if (assignment.assigneeId !== actorId && assignment.assignedById !== actorId) {
    throw new PuzzleAssignmentForbiddenError(
      "You can only remove your own puzzle assignments"
    );
  }
  await AppDataSource.getRepository(PuzzleAssignment).delete({ id });
  return true;
}
