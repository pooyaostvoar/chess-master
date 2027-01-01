export class PuzzleAssignmentNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Puzzle assignment not found");
    this.name = "PuzzleAssignmentNotFoundError";
  }
}

export class PuzzleAssignmentForbiddenError extends Error {
  readonly statusCode = 403;

  constructor(message = "You cannot assign this puzzle") {
    super(message);
    this.name = "PuzzleAssignmentForbiddenError";
  }
}

export class PuzzleAssignmentNoClassError extends Error {
  readonly statusCode = 403;

  constructor() {
    super("You can assign a puzzle after a class with this user");
    this.name = "PuzzleAssignmentNoClassError";
  }
}

export class PuzzleAssignmentExistsError extends Error {
  readonly statusCode = 409;

  constructor() {
    super("This puzzle is already assigned to that user");
    this.name = "PuzzleAssignmentExistsError";
  }
}

export class PuzzleAssignmentUserNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("User not found");
    this.name = "PuzzleAssignmentUserNotFoundError";
  }
}
