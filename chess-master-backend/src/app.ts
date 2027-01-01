import "./instrumentation";
import express, { Express } from "express";

import "reflect-metadata";
import bodyParser from "body-parser";
import { AppDataSource } from "./database/datasource";
import { googleRouter } from "./api/google";
import { hotmailRouter } from "./api/hotmail";
import { lichessRouter } from "./api/lichess";
import { passwordAuthRouter } from "./api/auth-password";
import cors from "cors";
import { passport } from "./middleware/passport";
const cookieParser = require("cookie-parser");

import { usersRouter } from "./api/user/router";
import { scheduleRouter } from "./api/schedule/router";

import { adminAuthRouter } from "./api/admin-auth";
import { adminUsersRouter } from "./api/admin-users";
import { adminStatsRouter } from "./api/admin-stats";
import { adminActivityRouter } from "./api/admin-activity";
import { sessionMiddleware } from "./middleware/session";
import http from "http";
import { initSocket } from "./socket";
import pushRouter from "./api/push";
import { messagesRouter } from "./api/messages/router";
import { adminSlotsRouter } from "./api/admin-slots";
import { adminBlogPostsRouter } from "./api/admin-blog-posts";
import { adminImagesRouter } from "./api/admin-images";
import { blogPostsRouter } from "./api/blog-posts";
import { commentsRouter } from "./api/comments";
import { puzzlesRouter } from "./api/puzzles";
import { puzzleAssignmentsRouter } from "./api/puzzle-assignments";
import { adminCommentsRouter } from "./api/admin-comments";
import { gameRouter } from "./api/game/router";
import { paymentRouter } from "./api/payments/router";
import { router as webhookRouter } from "./api/payments/webhook";
import { router as impersonateRouter } from "./api/admin-impersonate";
import { chatBotRouter } from "./api/chat-bot/router";
import { logsRouter } from "./api/logs";
import { logger } from "./utils/logger";
import { requestLogger } from "./middleware/request-logger";
import { healthRouter, healthHandler } from "./api/health";
import { startHeartbeatMonitor } from "./services/heartbeat";

export function createApp() {
  const isTesting = process.env.NODE_ENV === "test";

  if (!isTesting) {
    AppDataSource.initialize()
      .then(async () => {
        await AppDataSource.runMigrations();
        // here you can start to work with your database
      })
      .catch((error) => logger.error({ err: error }, "Failed to initialize database"));
  }

  const app: Express = express();

  // Trust proxy for correct client IP (x-forwarded-for) when behind nginx/load balancer
  app.set("trust proxy", 1);

  app.use(requestLogger);

  app.use("/health", healthRouter);
  app.get("/heartbeat", healthHandler);

  app.use("/payments/webhook", webhookRouter);
  app.use(bodyParser.json({ limit: "10mb" }));
  app.use(bodyParser.urlencoded({ extended: true, limit: "10mb" }));

  const corsOptions = {
    origin: [
      "http://localhost:3000",
      "http://localhost:3001",
      "http://localhost:3003",
      "http://localhost:3004",
      "http://185.141.61.15:3000",
      "http://185.141.61.15:3001",
      "http://185.141.61.15:3003",
      "http://185.141.61.15:3004",
    ],
    optionsSuccessStatus: 200, // For legacy browser support
    credentials: true,
  };

  app.use(cors(corsOptions));

  app.use(sessionMiddleware);

  app.use(passport.initialize());
  app.use(passport.session());
  app.use("/auth", googleRouter);
  app.use("/auth", hotmailRouter);
  app.use("/auth", lichessRouter);
  app.use("", passwordAuthRouter);
  app.use("/admin", adminAuthRouter);
  app.use("/admin/impersonate", impersonateRouter);
  app.use("/admin/users", adminUsersRouter);
  app.use("/admin/slots", adminSlotsRouter);
  app.use("/admin/posts", adminBlogPostsRouter);
  app.use("/admin/images", adminImagesRouter);
  app.use("/posts", blogPostsRouter);
  app.use("/comments", commentsRouter);
  app.use("/puzzles", puzzlesRouter);
  app.use("/puzzle-assignments", puzzleAssignmentsRouter);
  app.use("/admin/comments", adminCommentsRouter);
  app.use("/admin/stats", adminStatsRouter);
  app.use("/admin/activity", adminActivityRouter);
  app.use("/users", usersRouter);
  app.use("/schedule", scheduleRouter);
  app.use("/push", pushRouter);
  app.use("/messages", messagesRouter);
  app.use("/games/", gameRouter);
  app.use("/payments", paymentRouter);
  app.use("/chat-bot", chatBotRouter);
  app.use("/logs", logsRouter);
  app.use(cookieParser());
  return app;
}

if (process.env.NODE_ENV !== "test") {
  const port = 3004;
  const app = createApp();
  const server = http.createServer(app);

  // Attach Socket.IO
  const io = initSocket(server);

  server.listen(port, () => {
    logger.info({ port }, "Server is running");
    startHeartbeatMonitor();
  });
}
