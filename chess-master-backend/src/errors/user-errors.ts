export class MasterStudentsForbiddenError extends Error {
  readonly statusCode = 403;

  constructor() {
    super("Only masters can list their students");
    this.name = "MasterStudentsForbiddenError";
  }
}
