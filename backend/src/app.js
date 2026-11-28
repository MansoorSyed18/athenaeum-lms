import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { AppError } from "./repositories/errors.js";
import apiRoutes from "./routes/index.js";

export function createApp() {
  const app = express();

  const allowedOrigins =
    env.corsOrigin === "*"
      ? true
      : [
          ...env.corsOrigin.split(",").map((o) => o.trim()).filter(Boolean),
          ...(env.nodeEnv !== "production"
            ? ["http://localhost:5173", "http://127.0.0.1:5173"]
            : []),
        ];

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/", (req, res) => {
    res.json({
      name: "Library Management System API",
      docs: "/api/health",
    });
  });

  app.use("/api", apiRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
  });

  app.use((err, req, res, next) => {
    const status = err instanceof AppError ? err.statusCode : err.status || 500;
    const message = err.message || "Internal server error.";
    if (status >= 500) {
      console.error("[API Error]", err);
    }
    res.status(status).json({ error: message });
  });

  return app;
}
