import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import dotenv from "dotenv";
import Fastify from "fastify";
import { analysisRoutes } from "./routes/analysis.js";
import { listingsRoutes } from "./routes/listings.js";
import { uploadRoutes } from "./routes/uploads.js";
import { prisma } from "./db/prisma.js";

const app = Fastify({ logger: true });
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
dotenv.config({ path: resolve(projectRoot, ".env") });
const port = Number(process.env.PORT ?? 3001);
const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:5173";
const uploadDirectory = resolve(projectRoot, process.env.UPLOAD_DIR ?? "./uploads");

await app.register(cors, { origin: frontendUrl });
await app.register(multipart, {
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },
});
await mkdir(uploadDirectory, { recursive: true });
await app.register(fastifyStatic, {
  root: uploadDirectory,
  prefix: "/uploads/",
});
await app.register(uploadRoutes, { uploadDirectory });
await app.register(analysisRoutes, { uploadDirectory });
await app.register(listingsRoutes, { uploadDirectory, prismaClient: prisma });
app.addHook("onClose", async () => {
  await prisma.$disconnect();
});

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
