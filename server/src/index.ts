import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import "dotenv/config";
import { connectMongo } from "./db.js";
import { seedDatabase } from "./seed.js";
import { createApp } from "./app.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, "../../.env");
if (fs.existsSync(rootEnvPath)) {
  const dotenv = await import("dotenv");
  dotenv.config({ path: rootEnvPath });
}

const PORT = Number(process.env.PORT || 5000);

async function start() {
  const dbInfo = await connectMongo();
  await seedDatabase();
  const app = createApp();
  app.listen(PORT, () => {
    console.log(
      `BloodConnect MERN API running on http://localhost:${PORT} (MongoDB mode: ${dbInfo.mode})`
    );
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
