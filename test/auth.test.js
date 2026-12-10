const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_ACCESS_SECRET = "unit-test-secret-that-is-at-least-thirty-two-characters";
process.env.ACCESS_TOKEN_TTL_SECONDS = "900";

const { createAccessToken, requireAuth } = require("../src/auth");
const { getSchema } = require("../src/validation");

test("Bearer auth rejects missing and invalid tokens and accepts valid tokens", async (t) => {
  const app = express();
  app.get("/protected", requireAuth, (req, res) => res.json({ user: req.user }));
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))));

  assert.equal((await fetch(`${origin}/protected`)).status, 401);
  assert.equal(
    (await fetch(`${origin}/protected`, { headers: { authorization: "Bearer invalid" } })).status,
    401
  );

  const accessToken = createAccessToken({ id: 42 });
  assert.equal(Object.hasOwn(jwt.decode(accessToken), "role"), false);
  const response = await fetch(`${origin}/protected`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).user, { id: 42 });
});

test("registration validation accepts an unfinished profile without a role field", () => {
  const result = getSchema("register").safeParse({
    nama: "Mobile User",
    email: "USER@example.com",
    password: "mobile-password-123",
    role: "owner",
  });
  assert.equal(result.success, true);
  assert.equal(result.data.email, "user@example.com");
  assert.equal(Object.hasOwn(result.data, "role"), false);
  assert.equal(Object.hasOwn(result.data, "password_hash"), false);
});

test("user-owned log schemas do not require a client-supplied user_id", () => {
  const records = [
    ["workout_logs", {
      tanggal: "2026-01-02",
      total_durasi_menit: 30,
      total_kalori_terbakar: 210,
    }],
    ["nutrition_logs", {
      tanggal: "2026-01-02",
      waktu_makan: "sarapan",
    }],
    ["body_weight_logs", {
      tanggal: "2026-01-02",
      berat_kg: 70,
    }],
  ];

  for (const [resource, body] of records) {
    const result = getSchema(resource).safeParse(body);
    assert.equal(result.success, true, `${resource} should not require a client-supplied user_id`);
    assert.equal(Object.hasOwn(result.data, "user_id"), false);
  }
});
