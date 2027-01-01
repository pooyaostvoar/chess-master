import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import {
  PuzzleCategory,
  PuzzleDifficulty,
  PuzzleStatus,
} from "@chess-master/schemas";
import { User } from "./user";

@Entity("puzzle")
@Index("IDX_puzzle_masterId", ["masterId"])
@Index("IDX_puzzle_status", ["status"])
@Index("IDX_puzzle_category", ["category"])
@Index("IDX_puzzle_difficulty", ["difficulty"])
export class Puzzle {
  @PrimaryGeneratedColumn({ type: "int" })
  id: number;

  @Column({ type: "int" })
  masterId: number;

  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({
    name: "masterId",
    foreignKeyConstraintName: "FK_puzzle_master",
  })
  master: User;

  @Column({ type: "varchar", length: 200 })
  title: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "text" })
  fen: string;

  @Column({ type: "text" })
  solution: string;

  @Column({ type: "text" })
  category: PuzzleCategory;

  @Column({ type: "text" })
  difficulty: PuzzleDifficulty;

  @Column({ type: "text", default: PuzzleStatus.DRAFT })
  status: PuzzleStatus;

  @CreateDateColumn({ type: "timestamp" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updatedAt: Date;
}
