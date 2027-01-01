export class PuzzleNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Puzzle not found");
    this.name = "PuzzleNotFoundError";
  }
}

export class PuzzleForbiddenError extends Error {
  readonly statusCode = 403;

  constructor() {
    super("You can only change your own puzzles");
    this.name = "PuzzleForbiddenError";
  }
}

export class PuzzleNotMasterError extends Error {
  readonly statusCode = 403;

  constructor() {
    super("Only masters can manage puzzles");
    this.name = "PuzzleNotMasterError";
  }
}

export class InvalidPuzzleFenError extends Error {
  readonly statusCode = 400;

  constructor() {
    super("Invalid FEN");
    this.name = "InvalidPuzzleFenError";
  }
}

export class InvalidPuzzleSolutionError extends Error {
  readonly statusCode = 400;

  constructor() {
    super("Invalid PGN solution");
    this.name = "InvalidPuzzleSolutionError";
  }
}
