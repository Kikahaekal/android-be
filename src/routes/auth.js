const express = require("express");
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const prisma = require("../db");
const asyncHandler = require("../asyncHandler");
const { getSchema } = require("../validation");
const {
  accessTokenTtlSeconds,
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  publicUser,
  refreshTokenExpiry,
  requireAuth,
} = require("../auth");

const router = express.Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan autentikasi. Coba lagi nanti." },
});

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

function sessionResponse(user, refreshToken) {
  return {
    token_type: "Bearer",
    access_token: createAccessToken(user),
    expires_in: accessTokenTtlSeconds,
    refresh_token: refreshToken,
    user: publicUser(user),
  };
}

function parseBody(schemaName, body, res) {
  const parsed = getSchema(schemaName).safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validasi gagal", details: parsed.error.issues });
    return null;
  }
  return parsed.data;
}

router.post(
  "/register",
  authRateLimit,
  asyncHandler(async (req, res) => {
    const data = parseBody("register", req.body, res);
    if (!data) return;

    const refreshToken = createRefreshToken();
    const now = new Date();
    const password_hash = await bcrypt.hash(data.password, 12);
    const { password, ...profile } = data;
    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: { ...profile, password_hash, role: "user" },
      });
      await tx.refreshToken.create({
        data: {
          user_id: createdUser.id,
          token_hash: hashRefreshToken(refreshToken),
          expires_at: refreshTokenExpiry(now),
        },
      });
      return createdUser;
    });

    res.status(201).json({ data: sessionResponse(user, refreshToken) });
  })
);

router.post(
  "/login",
  authRateLimit,
  asyncHandler(async (req, res) => {
    const data = parseBody("login", req.body, res);
    if (!data) return;

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user || !(await bcrypt.compare(data.password, user.password_hash))) {
      return res.status(401).json({ error: "Email atau password salah" });
    }

    const refreshToken = createRefreshToken();
    await prisma.refreshToken.create({
      data: {
        user_id: user.id,
        token_hash: hashRefreshToken(refreshToken),
        expires_at: refreshTokenExpiry(),
      },
    });

    res.json({ data: sessionResponse(user, refreshToken) });
  })
);

router.post(
  "/refresh",
  authRateLimit,
  asyncHandler(async (req, res) => {
    const data = parseBody("refresh", req.body, res);
    if (!data) return;

    const now = new Date();
    const nextRefreshToken = createRefreshToken();
    const nextTokenHash = hashRefreshToken(nextRefreshToken);
    const user = await prisma.$transaction(async (tx) => {
      const currentToken = await tx.refreshToken.findUnique({
        where: { token_hash: hashRefreshToken(data.refresh_token) },
        include: { user: true },
      });
      if (!currentToken || currentToken.revoked_at || currentToken.expires_at <= now) {
        return null;
      }

      const claimedToken = await tx.refreshToken.updateMany({
        where: {
          id: currentToken.id,
          revoked_at: null,
          expires_at: { gt: now },
        },
        data: { revoked_at: now },
      });
      if (claimedToken.count !== 1) {
        return null;
      }

      await tx.refreshToken.create({
        data: {
          user_id: currentToken.user_id,
          token_hash: nextTokenHash,
          expires_at: refreshTokenExpiry(now),
        },
      });
      return currentToken.user;
    });

    if (!user) {
      return res.status(401).json({ error: "Refresh token tidak valid atau kedaluwarsa" });
    }

    res.json({ data: sessionResponse(user, nextRefreshToken) });
  })
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const data = parseBody("refresh", req.body, res);
    if (!data) return;

    await prisma.refreshToken.updateMany({
      where: {
        token_hash: hashRefreshToken(data.refresh_token),
        revoked_at: null,
      },
      data: { revoked_at: new Date() },
    });
    res.status(204).end();
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(401).json({ error: "Akun tidak ditemukan" });
    }
    res.json({ data: publicUser(user) });
  })
);

module.exports = router;
