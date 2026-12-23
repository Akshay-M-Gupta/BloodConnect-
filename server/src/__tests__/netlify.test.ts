import { afterAll, beforeAll, describe, expect, it } from "vitest";
import serverless from "serverless-http";
import { connectMongo, disconnectMongo } from "../db.js";
import { seedDatabase } from "../seed.js";
import { createApp } from "../app.js";

describe("Netlify Serverless Function Wrapper", () => {
  let handler: ReturnType<typeof serverless>;

  beforeAll(async () => {
    process.env.MONGODB_URI = "";
    process.env.NETLIFY = "";
    await connectMongo();
    await seedDatabase({ force: true });
    process.env.NETLIFY = "true";
    handler = serverless(createApp());
  }, 30000);

  afterAll(async () => {
    process.env.NETLIFY = "";
    await disconnectMongo();
  });

  function makeEvent(path: string, method = "GET") {
    return {
      httpMethod: method,
      path,
      headers: { host: "bloodconnect.netlify.app", "x-forwarded-proto": "https" },
      queryStringParameters: {},
      body: null,
      isBase64Encoded: false,
    };
  }

  it("handles direct /api/health and normalized /.netlify/functions/api/overview paths", async () => {
    const health = (await handler(makeEvent("/api/health"), {} as never)) as {
      statusCode: number;
      body: string;
    };
    expect(health.statusCode).toBe(200);
    expect(JSON.parse(health.body).platform).toBe("netlify");

    const overview = (await handler(
      makeEvent("/.netlify/functions/api/overview"),
      {} as never
    )) as { statusCode: number; body: string };
    expect(overview.statusCode).toBe(200);
    const parsed = JSON.parse(overview.body);
    expect(parsed.stats.verifiedFacilitiesCount).toBe(3);

    // Also handles redirect splat paths without /api prefix (e.g., /inventory)
    const inv = (await handler(makeEvent("/inventory"), {} as never)) as {
      statusCode: number;
      body: string;
    };
    expect(inv.statusCode).toBe(200);
    expect(JSON.parse(inv.body).facilities).toHaveLength(3);
  });

  it("sets Secure cookies when x-forwarded-proto is https", async () => {
    const res = (await handler(
      {
        httpMethod: "POST",
        path: "/.netlify/functions/api/auth/session",
        headers: {
          host: "bloodconnect.netlify.app",
          "x-forwarded-proto": "https",
          "content-type": "application/json",
        },
        queryStringParameters: {},
        body: JSON.stringify({ mode: "demo", email: "patient@bloodconnect.org" }),
        isBase64Encoded: false,
      },
      {} as never
    )) as { statusCode: number; headers?: Record<string, string>; multiValueHeaders?: Record<string, string[]> };

    expect(res.statusCode).toBe(200);
    const cookieHeader =
      res.headers?.["set-cookie"] ||
      res.multiValueHeaders?.["set-cookie"]?.[0] ||
      "";
    expect(cookieHeader).toContain("bc_session=");
    expect(cookieHeader).toContain("Secure");
  });
});
