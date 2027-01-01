import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPuzzle1784300000000 implements MigrationInterface {
  name = "AddPuzzle1784300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "puzzle" (
        "id" SERIAL NOT NULL,
        "masterId" integer NOT NULL,
        "title" character varying(200) NOT NULL,
        "description" text,
        "fen" text NOT NULL,
        "solution" text NOT NULL,
        "category" text NOT NULL,
        "difficulty" text NOT NULL,
        "status" text NOT NULL DEFAULT 'DRAFT',
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_puzzle_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_masterId" ON "puzzle" ("masterId")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_status" ON "puzzle" ("status")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_category" ON "puzzle" ("category")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_difficulty" ON "puzzle" ("difficulty")`
    );
    await queryRunner.query(`
      ALTER TABLE "puzzle"
      ADD CONSTRAINT "FK_puzzle_master"
      FOREIGN KEY ("masterId") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "puzzle" DROP CONSTRAINT "FK_puzzle_master"`
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzle_difficulty"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzle_category"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzle_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzle_masterId"`);
    await queryRunner.query(`DROP TABLE "puzzle"`);
  }
}
