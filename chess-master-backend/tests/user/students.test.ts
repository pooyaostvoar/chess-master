import request from "supertest";
import TestAgent from "supertest/lib/agent";
import { masterStudentListSchema } from "@chess-master/schemas";
import { AppDataSource } from "../../src/database/datasource";
import { ScheduleSlot } from "../../src/database/entity/schedule-slots";
import { SlotStatus } from "../../src/database/entity/types";
import { User } from "../../src/database/entity/user";
import { app, authAgent, unauthAgent } from "../setup";

let studentAgent: TestAgent;
let masterId: number;
let studentId: number;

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

describe("GET /users/students", () => {
  beforeEach(async () => {
    await seedMaster();
    await seedStudent();
  });

  it("requires a logged-in user", async () => {
    await unauthAgent.get("/users/students").expect(401);
  });

  it("rejects a student", async () => {
    const res = await studentAgent.get("/users/students").expect(403);
    expect(res.body.error).toBe("Only masters can list their students");
  });

  it("lists students who had a session with the master", async () => {
    const empty = await authAgent.get("/users/students").expect(200);
    expect(masterStudentListSchema.parse(empty.body).items).toEqual([]);

    await seedFinishedClass();

    const listed = await authAgent.get("/users/students").expect(200);
    const students = masterStudentListSchema.parse(listed.body).items;
    expect(students).toHaveLength(1);
    expect(students[0].id).toBe(studentId);
    expect(students[0].username).toBe("student");

    const searched = await authAgent
      .get("/users/students")
      .query({ q: "stud" })
      .expect(200);
    expect(masterStudentListSchema.parse(searched.body).items).toHaveLength(1);

    const missed = await authAgent
      .get("/users/students")
      .query({ q: "nobody" })
      .expect(200);
    expect(masterStudentListSchema.parse(missed.body).items).toEqual([]);
  });
});
