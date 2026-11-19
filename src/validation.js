const { z } = require("zod");

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Tanggal tidak valid")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const positiveInt = z.number().int().positive().max(2147483647);
const nonNegativeInt = z.number().int().nonnegative().max(2147483647);
const nonEmptyString = z.string().trim().min(1);
const hasAtMostTwoDecimalPlaces = (value) => {
  const [significand, exponent = "0"] = value.toString().toLowerCase().split("e");
  const decimalPlaces = (significand.split(".")[1] || "").length - Number(exponent);
  return decimalPlaces <= 2;
};
const decimal = (max) =>
  z
    .number()
    .finite()
    .nonnegative()
    .max(max)
    .refine(hasAtMostTwoDecimalPlaces, "Maksimal dua angka desimal");
const email = z.string().trim().email().max(100).transform((value) => value.toLowerCase());
const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password maksimal 72 byte");
const userProfileFields = {
  jenis_kelamin: z.enum(["L", "P"]).nullable().optional(),
  tanggal_lahir: date.nullable().optional(),
  tinggi_cm: decimal(999.99).nullable().optional(),
  level_aktivitas: nonEmptyString.nullable().optional(),
  tujuan: z.enum(["cutting", "bulking", "maintain"]).nullable().optional(),
  target_kalori: nonNegativeInt.nullable().optional(),
  target_protein: decimal(999999.99).nullable().optional(),
  target_karbo: decimal(999999.99).nullable().optional(),
  target_lemak: decimal(999999.99).nullable().optional(),
};

const schemas = {
  users: z.object({
    nama: z.string().trim().min(1).max(100),
    email,
    password,
    role: z.enum(["user", "admin"]).optional(),
    ...userProfileFields,
  }),
  register: z.object({
    nama: z.string().trim().min(1).max(100),
    email,
    password,
    ...userProfileFields,
  }),
  login: z.object({
    email,
    password: z.string().min(1).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password maksimal 72 byte"),
  }),
  refresh: z.object({
    refresh_token: z.string().length(64).regex(/^[A-Za-z0-9_-]+$/),
  }),
  workout_logs: z.object({
    user_id: positiveInt,
    tanggal: date,
    catatan: z.string().nullable().optional(),
    total_durasi_menit: nonNegativeInt,
    total_kalori_terbakar: decimal(999999.99),
  }),
  workout_log_items: z.object({
    workout_log_id: positiveInt,
    exercise_id: positiveInt,
    set_ke: positiveInt.max(127),
    reps: nonNegativeInt,
    beban_kg: decimal(9999.99),
    durasi_menit: decimal(9999.99),
  }),
  exercises: z.object({
    nama: z.string().trim().min(1).max(100),
    kategori: nonEmptyString,
    otot_utama: z.string().trim().min(1).max(50),
    met_value: decimal(99.99),
  }),
  nutrition_logs: z.object({
    user_id: positiveInt,
    tanggal: date,
    waktu_makan: z.enum(["sarapan", "siang", "malam", "snack"]),
  }),
  nutrition_log_items: z.object({
    nutrition_log_id: positiveInt,
    food_id: positiveInt,
    jumlah_gram: decimal(999999.99),
    kalori: decimal(999999.99),
    protein_g: decimal(999999.99),
    karbo_g: decimal(999999.99),
    lemak_g: decimal(999999.99),
  }),
  foods: z.object({
    nama: z.string().trim().min(1).max(100),
    kalori_per_100g: decimal(999999.99),
    protein_per_100g: decimal(999999.99),
    karbo_per_100g: decimal(999999.99),
    lemak_per_100g: decimal(999999.99),
  }),
  body_weight_logs: z.object({
    user_id: positiveInt,
    tanggal: date,
    berat_kg: decimal(999.99),
  }),
};

function getSchema(resource, partial = false) {
  const schema = schemas[resource];
  if (!schema) {
    throw new Error(`Skema tidak ditemukan untuk resource: ${resource}`);
  }

  return partial ? schema.partial().refine((data) => Object.keys(data).length > 0, "Minimal satu field harus diisi") : schema;
}

module.exports = { getSchema };
