import serverless from "serverless-http";
import { connectMongo } from "../../server/src/db.js";
import { seedDatabase } from "../../server/src/seed.js";
import { createApp } from "../../server/src/app.js";

const app = createApp();
const serverlessHandler = serverless(app);

let initPromise: Promise<void> | null = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectMongo();
      await seedDatabase();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export const handler = async (event: unknown, context: unknown) => {
  try {
    await ensureInitialized();
    return await serverlessHandler(event as never, context as never);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Serverless initialization failed";
    return {
      statusCode: message.includes("MONGODB_URI") ? 503 : 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: message }),
    };
  }
};
