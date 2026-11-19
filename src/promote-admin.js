require("dotenv").config();

const prisma = require("./db");

async function promoteAdmin() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error("Gunakan: npm run admin:promote -- user@example.com");
  }

  const user = await prisma.user.update({
    where: { email },
    data: { role: "admin" },
    select: { id: true, email: true },
  });
  await prisma.refreshToken.updateMany({
    where: { user_id: user.id, revoked_at: null },
    data: { revoked_at: new Date() },
  });
  console.log(`Akun ${user.email} sekarang admin. Login kembali untuk memperoleh role terbaru.`);
}

promoteAdmin()
  .catch((error) => {
    if (error.code === "P2025") {
      console.error("Akun tidak ditemukan; register akun terlebih dahulu.");
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
