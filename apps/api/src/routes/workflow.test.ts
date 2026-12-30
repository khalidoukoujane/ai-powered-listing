import assert from "node:assert/strict";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import type { Listing, PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import sharp from "sharp";
import test from "node:test";
import { analysisRoutes } from "./analysis.js";
import { listingsRoutes } from "./listings.js";
import { uploadRoutes } from "./uploads.js";

const analysis = {
  brand: null,
  category: "Shoulder bag",
  model: null,
  color: "Brown",
  material: null,
  visibleCondition: "Small visible scuff.",
  title: "Brown shoulder bag",
  description: "A brown shoulder bag with a small visible scuff.",
};

function createDatabaseMock() {
  let saved: Listing | null = null;
  const database = {
    listing: {
      create: async ({ data }: { data: Omit<Listing, "id" | "createdAt" | "updatedAt"> }) => {
        saved = {
          ...data,
          status: "DRAFT",
          id: "cmworkflowlisting00000000001",
          createdAt: new Date("2026-01-01T12:00:00.000Z"),
          updatedAt: new Date("2026-01-01T12:00:00.000Z"),
        };
        return saved;
      },
      findMany: async () => (saved ? [saved] : []),
      findUnique: async ({ where }: { where: { id: string } }) =>
        saved?.id === where.id ? saved : null,
      delete: async () => {
        const deleted = saved;
        saved = null;
        if (!deleted) throw new Error("Listing not found");
        return deleted;
      },
    },
  };
  return database as unknown as PrismaClient;
}

test("runs the upload, mocked analysis, editable save, retrieval, and delete workflow", async () => {
  const root = await mkdtemp(join(tmpdir(), "ai-lens-workflow-"));
  const uploadDirectory = join(root, "uploads");
  const app = Fastify();
  await app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  });
  await app.register(uploadRoutes, { uploadDirectory });
  await app.register(analysisRoutes, {
    uploadDirectory,
    analyzer: async () => analysis,
  });
  await app.register(listingsRoutes, {
    uploadDirectory,
    prismaClient: createDatabaseMock(),
  });

  try {
    await app.listen({ host: "127.0.0.1", port: 0 });
    const address = app.server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const png = await sharp({
      create: { width: 3, height: 3, channels: 3, background: "#9c775c" },
    }).png().toBuffer();
    const bytes = new Uint8Array(png.byteLength);
    bytes.set(png);
    const form = new FormData();
    form.append("image", new Blob([bytes.buffer], { type: "image/png" }), "sample.png");

    const uploadResponse = await fetch(`${baseUrl}/api/uploads`, {
      method: "POST",
      body: form,
    });
    assert.equal(uploadResponse.status, 201);
    const uploaded = (await uploadResponse.json()) as {
      imagePath: string;
      imageUrl: string;
    };

    const analysisResponse = await fetch(`${baseUrl}/api/ai/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imagePath: uploaded.imagePath }),
    });
    assert.equal(analysisResponse.status, 200);
    const generated = (await analysisResponse.json()) as typeof analysis;

    const editedListing = { ...generated, title: "Edited brown shoulder bag" };
    const createResponse = await fetch(`${baseUrl}/api/listings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imagePath: uploaded.imagePath, ...editedListing }),
    });
    assert.equal(createResponse.status, 201);
    const created = (await createResponse.json()) as Listing & { imageUrl: string };
    assert.equal(created.title, "Edited brown shoulder bag");
    assert.equal(created.status, "DRAFT");

    const listResponse = await fetch(`${baseUrl}/api/listings`);
    assert.equal(listResponse.status, 200);
    assert.equal(((await listResponse.json()) as Listing[]).length, 1);
    assert.equal((await fetch(`${baseUrl}/api/listings/${created.id}`)).status, 200);

    const storedImage = join(uploadDirectory, created.imagePath);
    await access(storedImage);
    const deleteResponse = await fetch(`${baseUrl}/api/listings/${created.id}`, {
      method: "DELETE",
    });
    assert.equal(deleteResponse.status, 204);
    await assert.rejects(access(storedImage));
  } finally {
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
});
