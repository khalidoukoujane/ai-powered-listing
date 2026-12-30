import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Listing, PrismaClient } from "@prisma/client";
import Fastify from "fastify";
import test from "node:test";
import { listingsRoutes } from "./listings.js";

const filename = "22222222-2222-4222-8222-222222222222.png";
const imagePath = `temp/${filename}`;
const now = new Date("2026-01-01T12:00:00.000Z");

function createDatabaseMock() {
  const records = new Map<string, Listing>();
  const database = {
    listing: {
      create: async ({ data }: { data: Omit<Listing, "id" | "createdAt" | "updatedAt"> }) => {
        const listing = {
          ...data,
          status: "DRAFT",
          id: "cmexamplelistingid00000001",
          createdAt: now,
          updatedAt: now,
        } satisfies Listing;
        records.set(listing.id, listing);
        return listing;
      },
      findMany: async () => [...records.values()],
      findUnique: async ({ where }: { where: { id: string } }) => records.get(where.id) ?? null,
      delete: async ({ where }: { where: { id: string } }) => {
        const listing = records.get(where.id);
        if (!listing) throw new Error("Listing not found");
        records.delete(where.id);
        return listing;
      },
    },
  };
  return database as unknown as PrismaClient;
}

async function withListingsApp(
  database: PrismaClient,
  run: (app: ReturnType<typeof Fastify>, uploadDirectory: string) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), "ai-lens-listings-"));
  const uploadDirectory = join(root, "uploads");
  const temporaryDirectory = join(uploadDirectory, "temp");
  await mkdir(temporaryDirectory, { recursive: true });
  await writeFile(join(temporaryDirectory, filename), Buffer.from("product image data"));

  const app = Fastify();
  await app.register(listingsRoutes, { uploadDirectory, prismaClient: database });
  try {
    await run(app, uploadDirectory);
  } finally {
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
}

const listingInput = {
  imagePath,
  brand: "Example brand",
  category: "Handbag",
  model: null,
  color: "Black",
  material: null,
  visibleCondition: "Small visible scuff.",
  title: "Black handbag",
  description: "A black handbag with a small visible scuff.",
};

test("creates, lists, retrieves, and deletes a saved listing and its image", async () => {
  await withListingsApp(createDatabaseMock(), async (app, uploadDirectory) => {
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/listings",
      payload: listingInput,
    });
    assert.equal(createResponse.statusCode, 201);
    const created = createResponse.json() as Listing & { imageUrl: string };
    assert.equal(created.title, listingInput.title);
    assert.equal(created.status, "DRAFT");
    assert.equal(created.imagePath, `listings/${filename}`);
    assert.equal(created.imageUrl, `/uploads/listings/${filename}`);

    await assert.rejects(access(join(uploadDirectory, imagePath)));
    assert.equal(
      (await readFile(join(uploadDirectory, "listings", filename))).toString(),
      "product image data",
    );

    const listResponse = await app.inject({ method: "GET", url: "/api/listings" });
    assert.equal(listResponse.statusCode, 200);
    assert.equal((listResponse.json() as Listing[]).length, 1);

    const detailResponse = await app.inject({
      method: "GET",
      url: `/api/listings/${created.id}`,
    });
    assert.equal(detailResponse.statusCode, 200);
    assert.equal((detailResponse.json() as Listing).id, created.id);

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/api/listings/${created.id}`,
    });
    assert.equal(deleteResponse.statusCode, 204);
    await assert.rejects(access(join(uploadDirectory, "listings", filename)));
  });
});

test("rejects empty required fields without moving the temporary image", async () => {
  await withListingsApp(createDatabaseMock(), async (app, uploadDirectory) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/listings",
      payload: { ...listingInput, title: " " },
    });

    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, "INVALID_LISTING");
    assert.equal((await readFile(join(uploadDirectory, imagePath))).toString(), "product image data");
  });
});
