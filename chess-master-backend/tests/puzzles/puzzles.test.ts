import request from "supertest";
import TestAgent from "supertest/lib/agent";
import {
  PuzzleCategory,
  PuzzleDifficulty,
  PuzzleStatus,
  puzzleDeletedSchema,
  puzzleErrorSchema,
  puzzleListSchema,
  puzzleSchema,
} from "@chess-master/schemas";
import { AppDataSource } from "../../src/database/datasource";
import { User } from "../../src/database/entity/user";
import { app, authAgent, unauthAgent } from "../setup";

let studentAgent: TestAgent;
let masterId: number;

const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const START_PGN = "1. e4 e5 2. Nf3";

const validPuzzle = {
  title: "Italian Game ideas",
  description: "Develop quickly and castle.",
  fen: START_FEN,
  solution: START_PGN,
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
}

async function createPuzzle(
  overrides: Partial<typeof validPuzzle> & { status?: PuzzleStatus } = {}
) {
  const res = await authAgent
    .post("/puzzles")
    .send({ ...validPuzzle, ...overrides })
    .expect(201);
  return puzzleSchema.parse(res.body);
}

describe("Puzzles API", () => {
  beforeEach(async () => {
    await seedMaster();
    await seedStudent();
  });

  describe("POST /puzzles", () => {
    it("requires a logged-in user", async () => {
      await unauthAgent.post("/puzzles").send(validPuzzle).expect(401);
    });

    it("rejects a student", async () => {
      const res = await studentAgent
        .post("/puzzles")
        .send(validPuzzle)
        .expect(403);

      expect(puzzleErrorSchema.parse(res.body).message).toBe(
        "Only masters can manage puzzles"
      );
    });

    it("creates a draft puzzle for a master", async () => {
      const puzzle = await createPuzzle();

      expect(puzzle).toMatchObject({
        masterId,
        title: validPuzzle.title,
        fen: START_FEN,
        solution: START_PGN,
        category: PuzzleCategory.OPENING,
        difficulty: PuzzleDifficulty.BEGINNER,
        status: PuzzleStatus.DRAFT,
      });
    });

    it("rejects an invalid body", async () => {
      const res = await authAgent
        .post("/puzzles")
        .send({ ...validPuzzle, title: "   " })
        .expect(400);

      expect(res.body.error).toBe("Invalid request data");
    });

    it("rejects an invalid FEN", async () => {
      const res = await authAgent
        .post("/puzzles")
        .send({ ...validPuzzle, fen: "not-a-fen" })
        .expect(400);

      expect(res.body.error).toBe("Invalid request data");
    });

    it("accepts a FEN without kings", async () => {
      const puzzle = await createPuzzle({
        fen: "8/8/5n2/8/8/4N3/8/8 w - - 0 1",
        solution: "1. Nc4",
      });

      expect(puzzle.fen).toBe("8/8/5n2/8/8/4N3/8/8 w - - 0 1");
      expect(puzzle.solution).toBe("1. Nc4");
    });

    it("accepts a solution that starts with Black to move", async () => {
      const puzzle = await createPuzzle({
        fen: "4k3/8/8/8/8/8/4Q3/4K3 b - - 0 1",
        solution: "1. ... Kd8 2. Qe7+ *",
      });

      expect(puzzle.fen).toBe("4k3/8/8/8/8/8/4Q3/4K3 b - - 0 1");
      expect(puzzle.solution).toBe("1. ... Kd8 2. Qe7+ *");
    });
  });

  describe("GET /puzzles", () => {
    it("lists puzzles with pagination", async () => {
      await createPuzzle({ title: "First" });
      await createPuzzle({ title: "Second" });

      const res = await unauthAgent
        .get("/puzzles")
        .query({ page: 1, pageSize: 1 })
        .expect(200);
      const body = puzzleListSchema.parse(res.body);

      expect(body.total).toBe(2);
      expect(body.items).toHaveLength(1);
      expect(body.page).toBe(1);
      expect(body.pageSize).toBe(1);
    });

    it("filters by masterId", async () => {
      await createPuzzle({ title: "Mine" });

      const res = await unauthAgent
        .get("/puzzles")
        .query({ masterId })
        .expect(200);
      const body = puzzleListSchema.parse(res.body);

      expect(body.total).toBe(1);
      expect(body.items[0].title).toBe("Mine");
      expect(body.items[0].masterId).toBe(masterId);
    });

    it("filters by category and difficulty", async () => {
      await createPuzzle({
        title: "Opening",
        category: PuzzleCategory.OPENING,
        difficulty: PuzzleDifficulty.BEGINNER,
      });
      await createPuzzle({
        title: "Endgame",
        category: PuzzleCategory.ENDGAME,
        difficulty: PuzzleDifficulty.EXPERT,
      });

      const res = await unauthAgent
        .get("/puzzles")
        .query({
          category: PuzzleCategory.ENDGAME,
          difficulty: PuzzleDifficulty.EXPERT,
        })
        .expect(200);
      const body = puzzleListSchema.parse(res.body);

      expect(body.total).toBe(1);
      expect(body.items[0].title).toBe("Endgame");
    });
  });

  describe("GET /puzzles/:id", () => {
    it("returns a published puzzle", async () => {
      const created = await createPuzzle({ status: PuzzleStatus.PUBLISHED });

      const res = await unauthAgent.get(`/puzzles/${created.id}`).expect(200);
      expect(puzzleSchema.parse(res.body).id).toBe(created.id);
    });

    it("hides a draft from other users", async () => {
      const created = await createPuzzle();

      const res = await unauthAgent.get(`/puzzles/${created.id}`).expect(404);
      expect(puzzleErrorSchema.parse(res.body).message).toBe("Puzzle not found");
    });

    it("lets the owner read a draft", async () => {
      const created = await createPuzzle();

      const res = await authAgent.get(`/puzzles/${created.id}`).expect(200);
      expect(puzzleSchema.parse(res.body).status).toBe(PuzzleStatus.DRAFT);
    });
  });

  describe("PATCH /puzzles/:id", () => {
    it("updates the owner's puzzle", async () => {
      const created = await createPuzzle();

      const res = await authAgent
        .patch(`/puzzles/${created.id}`)
        .send({
          title: "Updated title",
          status: PuzzleStatus.PUBLISHED,
        })
        .expect(200);

      const body = puzzleSchema.parse(res.body);
      expect(body.title).toBe("Updated title");
      expect(body.status).toBe(PuzzleStatus.PUBLISHED);
      expect(body.fen).toBe(START_FEN);
    });

    it("forbids editing someone else's puzzle", async () => {
      const created = await createPuzzle();

      const repo = AppDataSource.getRepository(User);
      const student = await repo.findOneByOrFail({ username: "student" });
      student.isMaster = true;
      await repo.save(student);

      const res = await studentAgent
        .patch(`/puzzles/${created.id}`)
        .send({ title: "Hijacked" })
        .expect(403);

      expect(puzzleErrorSchema.parse(res.body).message).toBe(
        "You can only change your own puzzles"
      );
    });

    it("returns 404 when the puzzle does not exist", async () => {
      const res = await authAgent
        .patch("/puzzles/99999")
        .send({ title: "Missing" })
        .expect(404);

      expect(puzzleErrorSchema.parse(res.body).message).toBe("Puzzle not found");
    });
  });

  describe("DELETE /puzzles/:id", () => {
    it("deletes the owner's puzzle", async () => {
      const created = await createPuzzle({ status: PuzzleStatus.PUBLISHED });

      const res = await authAgent.delete(`/puzzles/${created.id}`).expect(200);
      expect(puzzleDeletedSchema.parse(res.body).message).toBe("Puzzle deleted");

      const list = await unauthAgent.get("/puzzles").expect(200);
      expect(puzzleListSchema.parse(list.body).total).toBe(0);
    });

    it("forbids deleting someone else's puzzle", async () => {
      const created = await createPuzzle();

      const repo = AppDataSource.getRepository(User);
      const student = await repo.findOneByOrFail({ username: "student" });
      student.isMaster = true;
      await repo.save(student);

      await studentAgent.delete(`/puzzles/${created.id}`).expect(403);
    });
  });
});
