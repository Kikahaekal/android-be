require("dotenv").config();

const { assertAuthConfig } = require("./auth");
assertAuthConfig();

const app = require("./app");
const prisma = require("./db");

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`API berjalan di http://localhost:${port}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
