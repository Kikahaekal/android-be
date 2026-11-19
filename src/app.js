const express = require("express");
const { makeRouter } = require("./routes/crud");
const authRouter = require("./routes/auth");
const asyncHandler = require("./asyncHandler");
const { requireAuth } = require("./auth");
const prisma = require("./db");

const app = express();

app.use(express.json({ limit: "1mb" }));

app.get("/health", asyncHandler(async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
}));

app.use("/api/auth", authRouter);

const resources = [
  "users",
  "workout_logs",
  "workout_log_items",
  "exercises",
  "nutrition_logs",
  "nutrition_log_items",
  "foods",
  "body_weight_logs",
];

for (const resource of resources) {
  app.use(`/api/${resource}`, requireAuth, makeRouter(resource));
}

app.use((req, res) => {
  res.status(404).json({ error: "Endpoint tidak ditemukan" });
});

app.use((error, req, res, next) => {
  if (error.code === "P2002") {
    return res.status(409).json({ error: "Data dengan nilai unik tersebut sudah ada" });
  }
  if (error.code === "P2003") {
    return res.status(409).json({ error: "Relasi tidak valid atau data masih digunakan" });
  }
  if (error.code === "P2025") {
    return res.status(404).json({ error: "Data tidak ditemukan" });
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "JSON request tidak valid" });
  }

  console.error(error);
  res.status(500).json({ error: "Terjadi kesalahan pada server" });
});

module.exports = app;
