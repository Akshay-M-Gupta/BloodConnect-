import mongoose from "mongoose";

let memoryServer: { getUri: () => string; stop: () => Promise<unknown> } | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectMongo(): Promise<{
  mode: "external" | "memory";
  uri: string;
}> {
  const externalUri = process.env.MONGODB_URI?.trim();
  const isServerless = Boolean(
    process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  if (mongoose.connection.readyState === 1) {
    return {
      mode: externalUri ? "external" : "memory",
      uri: externalUri || memoryServer?.getUri() || "connected",
    };
  }

  if (externalUri) {
    if (!connectionPromise) {
      connectionPromise = mongoose
        .connect(externalUri, {
          maxPoolSize: isServerless ? 5 : 10,
          serverSelectionTimeoutMS: 6000,
        })
        .catch((err) => {
          connectionPromise = null;
          throw err;
        });
    }
    await connectionPromise;
    return { mode: "external", uri: externalUri };
  }

  if (isServerless) {
    throw new Error(
      "MONGODB_URI is not configured in Netlify Environment Variables. Create a free MongoDB Atlas M0 cluster and set MONGODB_URI in Netlify Site Configuration."
    );
  }

  if (!memoryServer) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: "bloodconnect" },
    });
  }

  const memUri = memoryServer!.getUri();
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(memUri);
  }
  await connectionPromise;
  return { mode: "memory", uri: memUri };
}

export async function disconnectMongo() {
  await mongoose.disconnect();
  connectionPromise = null;
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
