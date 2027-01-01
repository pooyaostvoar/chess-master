import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { Puzzle } from "./puzzle";
import { User } from "./user";

@Entity("puzzle_assignment")
@Unique("UQ_puzzle_assignment_puzzle_assignee", ["puzzleId", "assigneeId"])
@Index("IDX_puzzle_assignment_assigneeId", ["assigneeId"])
@Index("IDX_puzzle_assignment_assignedById", ["assignedById"])
@Index("IDX_puzzle_assignment_puzzleId", ["puzzleId"])
export class PuzzleAssignment {
  @PrimaryGeneratedColumn({ type: "int" })
  id: number;

  @Column({ type: "int" })
  puzzleId: number;

  @ManyToOne(() => Puzzle, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({
    name: "puzzleId",
    foreignKeyConstraintName: "FK_puzzle_assignment_puzzle",
  })
  puzzle: Puzzle;

  @Column({ type: "int" })
  assigneeId: number;

  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({
    name: "assigneeId",
    foreignKeyConstraintName: "FK_puzzle_assignment_assignee",
  })
  assignee: User;

  @Column({ type: "int" })
  assignedById: number;

  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({
    name: "assignedById",
    foreignKeyConstraintName: "FK_puzzle_assignment_assigned_by",
  })
  assignedBy: User;

  @CreateDateColumn({ type: "timestamp" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updatedAt: Date;
}
