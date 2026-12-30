import "dotenv/config";
import cors from "@fastify/cors";
import Fastify from "fastify";

const app = Fastify({ logger: true });
const port = Number(process.env.PORT ?? 3001);
const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:5173";

await app.register(cors, { origin: frontendUrl });

app.get("/api/health", async () => ({
  status: "ok",
  service: "ai-lens-api",
}));

try {
  await app.listen({ host: "0.0.0.0", port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
