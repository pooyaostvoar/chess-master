import { Router } from "express";
import {
  masterStudentListSchema,
  masterStudentQuerySchema,
  type MasterStudentQuery,
} from "@chess-master/schemas";
import { User } from "../../database/entity/user";
import { parseRequest } from "../../middleware/parse-request";
import { isAuthenticated } from "../../middleware/passport";
import { listMasterStudents } from "../../services/user.service";
import { MasterStudentsForbiddenError } from "../../errors/user-errors";
import { logRequestError } from "../../utils/log-request-error";

export const router = Router();

router.get(
  "/students",
  isAuthenticated,
  parseRequest({ queryParser: masterStudentQuerySchema }),
  async (req, res) => {
    try {
      const query = req.query as unknown as MasterStudentQuery;
      const user = req.user as User;
      const result = await listMasterStudents({
        masterId: user.id,
        q: query.q,
      });
      res.json(masterStudentListSchema.parse(result));
    } catch (err) {
      if (err instanceof MasterStudentsForbiddenError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      logRequestError(req, err, "Error listing master students");
      res.status(500).json({ error: "Internal server error" });
    }
  }
);
