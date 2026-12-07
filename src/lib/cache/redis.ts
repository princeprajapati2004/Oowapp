import { createClient } from "redis";
import { logBusinessEvent } from "@/lib/services/monitoring";

const redis = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
  socket: {
    reconnectStrategy: (retries) => Math.min(retries * 50, 500),
  },
});

redis.on("error", (err: Error) => {
  logBusinessEvent("Redis connection error", "error", { message: err.message });
});

redis.on("connect", () => {
  logBusinessEvent("Redis connected", "info", {});
});

// connect() is idempotent — safe to call multiple times
redis.connect().catch((err: Error) => {
  logBusinessEvent("Redis initial connect failed", "error", {
    message: err.message,
  });
});

export default redis;
