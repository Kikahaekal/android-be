require("dotenv").config();

const { test } = require("node:test");
const assert = require("node:assert/strict");

const runMySqlIntegrationTests = process.env.RUN_MYSQL_INTEGRATION_TESTS === "1";

test(
  "MySQL auth, token rotation, single-user CRUD, and shared catalog access",
  { skip: !runMySqlIntegrationTests },
  async (t) => {
    process.env.JWT_ACCESS_SECRET =
      process.env.JWT_ACCESS_SECRET || require("node:crypto").randomBytes(48).toString("base64url");

    const app = require("../src/app");
    const prisma = require("../src/db");
    const emails = [
      `mobile-${Date.now()}@example.com`,
      `mobile-other-${Date.now()}@example.com`,
    ];
    let exerciseId;
    let foodId;
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;

    t.after(async () => {
      await prisma.user.deleteMany({ where: { email: { in: emails } } });
      if (exerciseId) await prisma.exercise.deleteMany({ where: { id: exerciseId } });
      if (foodId) await prisma.food.deleteMany({ where: { id: foodId } });
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      await prisma.$disconnect();
    });

    const request = async (path, { method = "GET", body, token } = {}) => {
      const headers = {};
      if (body !== undefined) headers["content-type"] = "application/json";
      if (token) headers.authorization = `Bearer ${token}`;
      const response = await fetch(`${origin}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { response, data: response.status === 204 ? null : await response.json() };
    };

    const register = async (email, nama) => {
      const { response, data } = await request("/api/auth/register", {
        method: "POST",
        body: { nama, email, password: "mobile-password-123" },
      });
      assert.equal(response.status, 201);
      assert.equal(Object.hasOwn(data.data.user, "password_hash"), false);
      return data.data;
    };

    const userA = await register(emails[0], "Mobile User");
    const userB = await register(emails[1], "Other User");
    const health = await request("/health");
    assert.equal(health.response.status, 200);
    assert.equal((await request("/api/body_weight_logs")).response.status, 401);
    assert.equal(
      (await request(`/api/users/${userA.user.id}`, { token: userB.access_token })).response.status,
      404
    );
    const updatedProfile = await request(`/api/users/${userA.user.id}`, {
      method: "PATCH",
      token: userA.access_token,
      body: { nama: "Updated Mobile User" },
    });
    assert.equal(updatedProfile.response.status, 200);

    const exercise = await request("/api/exercises", {
      method: "POST",
      token: userA.access_token,
      body: { nama: "Squat", kategori: "strength", otot_utama: "legs", met_value: 5 },
    });
    assert.equal(exercise.response.status, 201);
    exerciseId = exercise.data.data.id;
    assert.equal(
      (await request(`/api/exercises/${exerciseId}`, { token: userB.access_token })).response.status,
      200
    );
    const updatedExercise = await request(`/api/exercises/${exerciseId}`, {
      method: "PATCH",
      token: userB.access_token,
      body: { nama: "Goblet Squat" },
    });
    assert.equal(updatedExercise.response.status, 200);
    const food = await request("/api/foods", {
      method: "POST",
      token: userA.access_token,
      body: {
        nama: "Oat",
        kalori_per_100g: 389,
        protein_per_100g: 16.9,
        karbo_per_100g: 66.3,
        lemak_per_100g: 6.9,
      },
    });
    assert.equal(food.response.status, 201);
    foodId = food.data.data.id;
    assert.equal(
      (await request(`/api/foods/${foodId}`, { token: userB.access_token })).response.status,
      200
    );
    const updatedFood = await request(`/api/foods/${foodId}`, {
      method: "PATCH",
      token: userB.access_token,
      body: { nama: "Rolled Oat" },
    });
    assert.equal(updatedFood.response.status, 200);
    assert.equal((await request("/api/users", { token: userA.access_token })).data.data.length, 1);
    assert.equal(
      (await request("/api/users", {
        method: "POST",
        token: userA.access_token,
        body: { nama: "Another Account", email: emails[1], password: "mobile-password-123" },
      })).response.status,
      405
    );

    const workout = await request("/api/workout_logs", {
      method: "POST",
      token: userA.access_token,
      body: {
        tanggal: "2026-01-02",
        total_durasi_menit: 45,
        total_kalori_terbakar: 250,
      },
    });
    assert.equal(workout.response.status, 201);
    assert.equal(workout.data.data.user_id, userA.user.id);
    const workoutItem = await request("/api/workout_log_items", {
      method: "POST",
      token: userA.access_token,
      body: {
        workout_log_id: workout.data.data.id,
        exercise_id: exerciseId,
        set_ke: 3,
        reps: 10,
        beban_kg: 40,
        durasi_menit: 5,
      },
    });
    assert.equal(workoutItem.response.status, 201);
    const invalidExerciseItem = await request("/api/workout_log_items", {
      method: "POST",
      token: userA.access_token,
      body: {
        workout_log_id: workout.data.data.id,
        exercise_id: 2147483647,
        set_ke: 1,
        reps: 1,
        beban_kg: 0,
        durasi_menit: 5,
      },
    });
    assert.equal(invalidExerciseItem.response.status, 404);

    const weight = await request("/api/body_weight_logs", {
      method: "POST",
      token: userA.access_token,
      body: { user_id: userB.user.id, tanggal: "2026-01-02", berat_kg: 70.5 },
    });
    assert.equal(weight.response.status, 201);
    assert.equal(weight.data.data.user_id, userA.user.id);
    assert.equal(
      (await request(`/api/body_weight_logs/${weight.data.data.id}`, { token: userB.access_token })).response.status,
      404
    );
    const nutrition = await request("/api/nutrition_logs", {
      method: "POST",
      token: userA.access_token,
      body: { user_id: userB.user.id, tanggal: "2026-01-02", waktu_makan: "sarapan" },
    });
    assert.equal(nutrition.response.status, 201);
    const nutritionItem = await request("/api/nutrition_log_items", {
      method: "POST",
      token: userA.access_token,
      body: {
        nutrition_log_id: nutrition.data.data.id,
        food_id: foodId,
        jumlah_gram: 50,
        kalori: 194.5,
        protein_g: 8.45,
        karbo_g: 33.15,
        lemak_g: 3.45,
      },
    });
    assert.equal(nutritionItem.response.status, 201);
    const invalidFoodItem = await request("/api/nutrition_log_items", {
      method: "POST",
      token: userA.access_token,
      body: {
        nutrition_log_id: nutrition.data.data.id,
        food_id: 2147483647,
        jumlah_gram: 10,
        kalori: 10,
        protein_g: 1,
        karbo_g: 1,
        lemak_g: 1,
      },
    });
    assert.equal(invalidFoodItem.response.status, 404);

    const refreshed = await request("/api/auth/refresh", {
      method: "POST",
      body: { refresh_token: userA.refresh_token },
    });
    assert.equal(refreshed.response.status, 200);
    assert.equal(
      (await request("/api/auth/refresh", {
        method: "POST",
        body: { refresh_token: userA.refresh_token },
      })).response.status,
      401
    );
    const logout = await request("/api/auth/logout", {
      method: "POST",
      body: { refresh_token: refreshed.data.data.refresh_token },
    });
    assert.equal(logout.response.status, 204);
    assert.equal(
      (await request("/api/auth/refresh", {
        method: "POST",
        body: { refresh_token: refreshed.data.data.refresh_token },
      })).response.status,
      401
    );

    assert.equal(
      (await request(`/api/users/${userA.user.id}`, { method: "DELETE", token: userA.access_token })).response.status,
      204
    );
    assert.equal(
      (await request(`/api/exercises/${exerciseId}`, { method: "DELETE", token: userB.access_token })).response.status,
      204
    );
    exerciseId = null;
    assert.equal(
      (await request(`/api/foods/${foodId}`, { method: "DELETE", token: userB.access_token })).response.status,
      204
    );
    foodId = null;
  }
);
