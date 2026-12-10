const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../db");
const asyncHandler = require("../asyncHandler");
const { getSchema } = require("../validation");

const resources = {
  users: prisma.user,
  workout_logs: prisma.workoutLog,
  workout_log_items: prisma.workoutLogItem,
  exercises: prisma.exercise,
  nutrition_logs: prisma.nutritionLog,
  nutrition_log_items: prisma.nutritionLogItem,
  foods: prisma.food,
  body_weight_logs: prisma.bodyWeightLog,
};

function ownerWhere(resource, userId) {
  switch (resource) {
    case "users":
      return { id: userId };
    case "workout_logs":
    case "nutrition_logs":
    case "body_weight_logs":
      return { user_id: userId };
    case "workout_log_items":
      return { workout_log: { is: { user_id: userId } } };
    case "nutrition_log_items":
      return { nutrition_log: { is: { user_id: userId } } };
    default:
      return {};
  }
}

function publicRecord(resource, record) {
  if (resource !== "users" || !record) {
    return record;
  }

  const { password_hash, ...safeRecord } = record;
  return safeRecord;
}

async function ownsParent(resource, parentId, userId) {
  const parent =
    resource === "workout_log_items"
      ? await prisma.workoutLog.findFirst({ where: { id: parentId, user_id: userId }, select: { id: true } })
      : await prisma.nutritionLog.findFirst({ where: { id: parentId, user_id: userId }, select: { id: true } });
  return Boolean(parent);
}

async function hasValidCatalogReference(resource, data) {
  if (resource === "workout_log_items" && data.exercise_id !== undefined) {
    return Boolean(await prisma.exercise.findUnique({ where: { id: data.exercise_id }, select: { id: true } }));
  }
  if (resource === "nutrition_log_items" && data.food_id !== undefined) {
    return Boolean(await prisma.food.findUnique({ where: { id: data.food_id }, select: { id: true } }));
  }
  return true;
}

function makeRouter(resource) {
  const router = express.Router();
  const model = resources[resource];

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const page = Number(req.query.page || 1);
      const limit = Number(req.query.limit || 50);
      if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ error: "page harus >= 1 dan limit harus antara 1-100" });
      }

      const where = ownerWhere(resource, req.user.id);
      const [records, total] = await Promise.all([
        model.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { id: "asc" },
        }),
        model.count({ where }),
      ]);

      res.json({
        data: records.map((record) => publicRecord(resource, record)),
        pagination: { page, limit, total },
      });
    })
  );

  router.post(
    "/",
    asyncHandler(async (req, res) => {
      if (resource === "users") {
        return res.status(405).json({ error: "Gunakan /api/auth/register untuk membuat akun" });
      }

      const parsed = getSchema(resource).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validasi gagal", details: parsed.error.issues });
      }

      const data = { ...parsed.data };
      if (["workout_logs", "nutrition_logs", "body_weight_logs"].includes(resource)) {
        data.user_id = req.user.id;
      }
      if (
        resource === "workout_log_items" &&
        !(await ownsParent(resource, data.workout_log_id, req.user.id))
      ) {
        return res.status(404).json({ error: "Data induk tidak ditemukan" });
      }
      if (
        resource === "nutrition_log_items" &&
        !(await ownsParent(resource, data.nutrition_log_id, req.user.id))
      ) {
        return res.status(404).json({ error: "Data induk tidak ditemukan" });
      }
      if (!(await hasValidCatalogReference(resource, data))) {
        return res.status(404).json({ error: "Data referensi tidak ditemukan" });
      }

      const record = await model.create({ data });
      res.status(201).json({ data: publicRecord(resource, record) });
    })
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "id harus berupa bilangan bulat positif" });
      }

      const record = await model.findFirst({
        where: { AND: [{ id }, ownerWhere(resource, req.user.id)] },
      });
      if (!record) {
        return res.status(404).json({ error: "Data tidak ditemukan" });
      }

      res.json({ data: publicRecord(resource, record) });
    })
  );

  router.patch(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "id harus berupa bilangan bulat positif" });
      }

      const parsed = getSchema(resource, true).safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validasi gagal", details: parsed.error.issues });
      }

      const existing = await model.findFirst({
        where: { AND: [{ id }, ownerWhere(resource, req.user.id)] },
        select: { id: true },
      });
      if (!existing) {
        return res.status(404).json({ error: "Data tidak ditemukan" });
      }

      const data = { ...parsed.data };
      let passwordChanged = false;
      if (resource === "users") {
        if (data.password !== undefined) {
          passwordChanged = true;
          data.password_hash = await bcrypt.hash(data.password, 12);
          delete data.password;
        }
      } else {
        if (["workout_logs", "nutrition_logs", "body_weight_logs"].includes(resource)) {
          data.user_id = req.user.id;
        }
        if (
          resource === "workout_log_items" &&
          data.workout_log_id !== undefined &&
          !(await ownsParent(resource, data.workout_log_id, req.user.id))
        ) {
          return res.status(404).json({ error: "Data induk tidak ditemukan" });
        }
        if (
          resource === "nutrition_log_items" &&
          data.nutrition_log_id !== undefined &&
          !(await ownsParent(resource, data.nutrition_log_id, req.user.id))
        ) {
          return res.status(404).json({ error: "Data induk tidak ditemukan" });
        }
        if (!(await hasValidCatalogReference(resource, data))) {
          return res.status(404).json({ error: "Data referensi tidak ditemukan" });
        }
      }

      const record = passwordChanged
        ? await prisma.$transaction(async (tx) => {
            const updatedUser = await tx.user.update({ where: { id }, data });
            await tx.refreshToken.updateMany({
              where: { user_id: id, revoked_at: null },
              data: { revoked_at: new Date() },
            });
            return updatedUser;
          })
        : await model.update({ where: { id }, data });
      res.json({ data: publicRecord(resource, record) });
    })
  );

  router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "id harus berupa bilangan bulat positif" });
      }

      const existing = await model.findFirst({
        where: { AND: [{ id }, ownerWhere(resource, req.user.id)] },
        select: { id: true },
      });
      if (!existing) {
        return res.status(404).json({ error: "Data tidak ditemukan" });
      }

      await model.delete({ where: { id } });
      res.status(204).end();
    })
  );

  return router;
}

module.exports = { makeRouter };
