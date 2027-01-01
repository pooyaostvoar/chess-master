import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPuzzleAssignment1784400000000 implements MigrationInterface {
  name = "AddPuzzleAssignment1784400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "puzzle_assignment" (
        "id" SERIAL NOT NULL,
        "puzzleId" integer NOT NULL,
        "assigneeId" integer NOT NULL,
        "assignedById" integer NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_puzzle_assignment_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_puzzle_assignment_puzzle_assignee" UNIQUE ("puzzleId", "assigneeId")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_assignment_assigneeId" ON "puzzle_assignment" ("assigneeId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_assignment_assignedById" ON "puzzle_assignment" ("assignedById")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_assignment_puzzleId" ON "puzzle_assignment" ("puzzleId")`
    );
    await queryRunner.query(`
      ALTER TABLE "puzzle_assignment"
      ADD CONSTRAINT "FK_puzzle_assignment_puzzle"
      FOREIGN KEY ("puzzleId") REFERENCES "puzzle"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "puzzle_assignment"
      ADD CONSTRAINT "FK_puzzle_assignment_assignee"
      FOREIGN KEY ("assigneeId") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE "puzzle_assignment"
      ADD CONSTRAINT "FK_puzzle_assignment_assigned_by"
      FOREIGN KEY ("assignedById") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "puzzle_assignment" DROP CONSTRAINT "FK_puzzle_assignment_assigned_by"`
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_assignment" DROP CONSTRAINT "FK_puzzle_assignment_assignee"`
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_assignment" DROP CONSTRAINT "FK_puzzle_assignment_puzzle"`
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_puzzle_assignment_puzzleId"`
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_puzzle_assignment_assignedById"`
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_puzzle_assignment_assigneeId"`
    );
    await queryRunner.query(`DROP TABLE "puzzle_assignment"`);
  }
}
