const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const issuer = "fitness-tracker-api";
const audience = "fitness-tracker-mobile";
const accessTokenTtlSeconds = Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 900);
const refreshTokenDays = Number(process.env.REFRESH_TOKEN_DAYS || 30);

function getAccessTokenSecret() {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_ACCESS_SECRET harus diatur dan memiliki minimal 32 karakter");
  }
  return secret;
}

function assertAuthConfig() {
  getAccessTokenSecret();
  if (!Number.isInteger(accessTokenTtlSeconds) || accessTokenTtlSeconds < 60) {
    throw new Error("ACCESS_TOKEN_TTL_SECONDS harus bilangan bulat minimal 60");
  }
  if (!Number.isInteger(refreshTokenDays) || refreshTokenDays < 1) {
    throw new Error("REFRESH_TOKEN_DAYS harus bilangan bulat positif");
  }
}

function createAccessToken(user) {
  return jwt.sign(
    { role: user.role },
    getAccessTokenSecret(),
    {
      subject: String(user.id),
      issuer,
      audience,
      expiresIn: accessTokenTtlSeconds,
    }
  );
}

function createRefreshToken() {
  return crypto.randomBytes(48).toString("base64url");
}

function hashRefreshToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function refreshTokenExpiry(from = new Date()) {
  return new Date(from.getTime() + refreshTokenDays * 24 * 60 * 60 * 1000);
}

function publicUser(user) {
  const { password_hash, ...safeUser } = user;
  return safeUser;
}

function requireAuth(req, res, next) {
  const authorization = req.get("authorization");
  const match = authorization && /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) {
    return res.status(401).json({ error: "Token autentikasi diperlukan" });
  }

  let claims;
  try {
    claims = jwt.verify(match[1], getAccessTokenSecret(), { issuer, audience });
  } catch {
    return res.status(401).json({ error: "Token autentikasi tidak valid atau kedaluwarsa" });
  }

  const userId = Number(claims.sub);
  if (!Number.isInteger(userId) || userId < 1 || typeof claims.role !== "string") {
    return res.status(401).json({ error: "Token autentikasi tidak valid" });
  }
  req.user = { id: userId, role: claims.role };
  return next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Akses admin diperlukan" });
  }
  next();
}

module.exports = {
  assertAuthConfig,
  createAccessToken,
  createRefreshToken,
  hashRefreshToken,
  refreshTokenExpiry,
  publicUser,
  requireAuth,
  requireAdmin,
  accessTokenTtlSeconds,
};
