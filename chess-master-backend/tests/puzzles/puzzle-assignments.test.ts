import request from "supertest";
import TestAgent from "supertest/lib/agent";
import {
  PuzzleCategory,
  PuzzleDifficulty,
  PuzzleStatus,
  puzzleAssignmentDeletedSchema,
  puzzleAssignmentErrorSchema,
  puzzleAssignmentListSchema,
  puzzleAssignmentSchema,
  puzzleSchema,
} from "@chess-master/schemas";
import { AppDataSource } from "../../src/database/datasource";
import { ScheduleSlot } from "../../src/database/entity/schedule-slots";
import { SlotStatus } from "../../src/database/entity/types";
import { User } from "../../src/database/entity/user";
import { app, authAgent, unauthAgent } from "../setup";

let studentAgent: TestAgent;
let masterId: number;
let studentId: number;

const validPuzzle = {
  title: "Italian Game ideas",
  description: "Develop quickly and castle.",
  fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  solution: "1. e4 e5 2. Nf3",
  category: PuzzleCategory.OPENING,
  difficulty: PuzzleDifficulty.BEGINNER,
};

async function seedMaster() {
  const repo = AppDataSource.getRepository(User);
  const master = await repo.findOneByOrFail({ username: "seeduser" });
  master.isMaster = true;
  master.title = "GM";
  await repo.save(master);
  masterId = master.id;
}

async function seedStudent() {
  studentAgent = request.agent(app);
  await studentAgent
    .post("/signup")
    .send({ username: "student", password: "mypassword" })
    .expect(200);
  await studentAgent
    .post("/login")
    .send({ username: "student", password: "mypassword" })
    .expect(200);
  const student = await AppDataSource.getRepository(User).findOneByOrFail({
    username: "student",
  });
  studentId = student.id;
}

async function createPublishedPuzzle() {
  const res = await authAgent
    .post("/puzzles")
    .send({ ...validPuzzle, status: PuzzleStatus.PUBLISHED })
    .expect(201);
  return puzzleSchema.parse(res.body);
}

async function seedFinishedClass() {
  const repo = AppDataSource.getRepository(ScheduleSlot);
  await repo.save(
    repo.create({
      master: { id: masterId } as User,
      reservedBy: { id: studentId } as User,
      reservedById: studentId,
      startTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 60 * 60 * 1000),
      status: SlotStatus.Booked,
    })
  );
}

describe("Puzzle assignments API", () => {
  beforeEach(async () => {
    await seedMaster();
    await seedStudent();
  });

  it("requires a logged-in user", async () => {
    await unauthAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: 1 })
      .expect(401);
  });

  it("lets a user assign a published puzzle to themselves", async () => {
    const puzzle = await createPublishedPuzzle();

    const res = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id })
      .expect(201);
    const body = puzzleAssignmentSchema.parse(res.body);

    expect(body.puzzleId).toBe(puzzle.id);
    expect(body.assigneeId).toBe(studentId);
    expect(body.assignedById).toBe(studentId);
    expect(body.puzzle.title).toBe(validPuzzle.title);
  });

  it("rejects assigning a draft puzzle the user does not own", async () => {
    const created = await authAgent.post("/puzzles").send(validPuzzle).expect(201);
    const puzzle = puzzleSchema.parse(created.body);

    const res = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id })
      .expect(404);

    expect(puzzleAssignmentErrorSchema.parse(res.body).message).toBe(
      "Puzzle not found"
    );
  });

  it("rejects a master assigning a puzzle without a shared class", async () => {
    const puzzle = await createPublishedPuzzle();

    const res = await authAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id, userId: studentId })
      .expect(403);

    expect(puzzleAssignmentErrorSchema.parse(res.body).message).toBe(
      "You can assign a puzzle after a class with this user"
    );
  });

  it("lets a master assign a puzzle after a class with the student", async () => {
    const puzzle = await createPublishedPuzzle();
    await seedFinishedClass();

    const res = await authAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id, userId: studentId })
      .expect(201);
    const body = puzzleAssignmentSchema.parse(res.body);

    expect(body.assigneeId).toBe(studentId);
    expect(body.assignedById).toBe(masterId);

    const mine = await studentAgent
      .get("/puzzle-assignments/assigned-to-me")
      .expect(200);
    expect(puzzleAssignmentListSchema.parse(mine.body).total).toBe(1);

    const assignedByMaster = await studentAgent
      .get("/puzzle-assignments/assigned-to-me")
      .query({ assignedById: masterId })
      .expect(200);
    expect(puzzleAssignmentListSchema.parse(assignedByMaster.body).total).toBe(1);

    const byPuzzleIds = await studentAgent
      .get("/puzzle-assignments/assigned-to-me")
      .query({ puzzleIds: String(puzzle.id) })
      .expect(200);
    expect(puzzleAssignmentListSchema.parse(byPuzzleIds.body).total).toBe(1);

    const assignedByMe = await authAgent
      .get("/puzzle-assignments/assigned-by-me")
      .expect(200);
    expect(puzzleAssignmentListSchema.parse(assignedByMe.body).total).toBe(1);
  });

  it("rejects assigning a puzzle to someone without a shared class", async () => {
    const puzzle = await createPublishedPuzzle();

    const res = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id, userId: masterId })
      .expect(403);

    expect(puzzleAssignmentErrorSchema.parse(res.body).message).toBe(
      "You can assign a puzzle after a class with this user"
    );
  });

  it("lets a student assign a puzzle to a master after a class together", async () => {
    const puzzle = await createPublishedPuzzle();
    await seedFinishedClass();

    const res = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id, userId: masterId })
      .expect(201);
    const body = puzzleAssignmentSchema.parse(res.body);

    expect(body.assigneeId).toBe(masterId);
    expect(body.assignedById).toBe(studentId);
  });

  it("rejects a duplicate assignment", async () => {
    const puzzle = await createPublishedPuzzle();
    await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id })
      .expect(201);

    const res = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id })
      .expect(409);

    expect(puzzleAssignmentErrorSchema.parse(res.body).message).toBe(
      "This puzzle is already assigned to that user"
    );
  });

  it("lets the assignee delete the assignment", async () => {
    const puzzle = await createPublishedPuzzle();
    const created = await studentAgent
      .post("/puzzle-assignments")
      .send({ puzzleId: puzzle.id })
      .expect(201);
    const assignment = puzzleAssignmentSchema.parse(created.body);

    const res = await studentAgent
      .delete(`/puzzle-assignments/${assignment.id}`)
      .expect(200);
    expect(puzzleAssignmentDeletedSchema.parse(res.body).message).toBe(
      "Puzzle assignment deleted"
    );
  });
});
