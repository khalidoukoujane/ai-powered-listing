import { mkdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import type { Listing, PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import {
  createListingSchema,
  listingIdSchema,
  type CreateListingInput,
} from "../schemas/listing.js";

type ListingsRoutesOptions = {
  uploadDirectory: string;
  prismaClient?: PrismaClient;
};

type ListingError = {
  error: {
    code: string;
    message: string;
  };
};

function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
) {
  return reply.code(statusCode).send({ error: { code, message } } satisfies ListingError);
}

function withImageUrl(listing: Listing) {
  return {
    ...listing,
    imageUrl: `/uploads/${listing.imagePath}`,
  };
}

function getSafeStoredImagePath(imagePath: string): string | null {
  if (!/^listings\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(imagePath)) return null;
  return imagePath;
}

function getFileErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

export const listingsRoutes: FastifyPluginAsync<ListingsRoutesOptions> = async (
  app,
  { uploadDirectory, prismaClient },
) => {
  const database = prismaClient;
  const listingsDirectory = join(uploadDirectory, "listings");
  await mkdir(listingsDirectory, { recursive: true });

  if (!database) {
    throw new Error("A Prisma client must be provided to register listing routes.");
  }

  app.post("/api/listings", async (request, reply) => {
    const parsed = createListingSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, 400, "INVALID_LISTING", "Check the listing fields and try again.");
    }

    const input: CreateListingInput = parsed.data;
    const filename = input.imagePath.split("/").at(-1);
    if (!filename) {
      return sendError(reply, 400, "INVALID_IMAGE_PATH", "The uploaded image path is invalid.");
    }

    const temporaryPath = join(uploadDirectory, "temp", filename);
    const storedImagePath = `listings/${filename}`;
    const permanentPath = join(uploadDirectory, "listings", filename);
    try {
      await rename(temporaryPath, permanentPath);
    } catch (error) {
      if (getFileErrorCode(error) === "ENOENT") {
        return sendError(reply, 404, "UPLOAD_NOT_FOUND", "The temporary upload was not found.");
      }
      request.log.error({ err: error }, "Could not move image into listing storage");
      return sendError(reply, 500, "IMAGE_STORE_FAILED", "The image could not be saved.");
    }

    try {
      const listing = await database.listing.create({
        data: {
          imagePath: storedImagePath,
          brand: input.brand,
          category: input.category,
          model: input.model,
          color: input.color,
          material: input.material,
          visibleCondition: input.visibleCondition,
          title: input.title,
          description: input.description,
        },
      });
      return reply.code(201).send(withImageUrl(listing));
    } catch (error) {
      await rename(permanentPath, temporaryPath).catch((rollbackError) => {
        request.log.error({ err: rollbackError }, "Could not restore temporary upload after save failure");
      });
      request.log.error({ err: error }, "Could not create listing");
      return sendError(reply, 500, "LISTING_SAVE_FAILED", "The listing could not be saved.");
    }
  });

  app.get("/api/listings", async (request, reply) => {
    try {
      const listings = await database.listing.findMany({
        orderBy: { createdAt: "desc" },
      });
      return listings.map(withImageUrl);
    } catch (error) {
      request.log.error({ err: error }, "Could not retrieve listings");
      return sendError(reply, 500, "LISTINGS_FETCH_FAILED", "Listings could not be loaded.");
    }
  });

  app.get<{ Params: { id: string } }>("/api/listings/:id", async (request, reply) => {
    const parsedId = listingIdSchema.safeParse(request.params.id);
    if (!parsedId.success) {
      return sendError(reply, 400, "INVALID_LISTING_ID", "The listing ID is invalid.");
    }

    try {
      const listing = await database.listing.findUnique({
        where: { id: parsedId.data },
      });
      if (!listing) {
        return sendError(reply, 404, "LISTING_NOT_FOUND", "The listing was not found.");
      }
      return withImageUrl(listing);
    } catch (error) {
      request.log.error({ err: error }, "Could not retrieve listing");
      return sendError(reply, 500, "LISTING_FETCH_FAILED", "The listing could not be loaded.");
    }
  });

  app.delete<{ Params: { id: string } }>("/api/listings/:id", async (request, reply) => {
    const parsedId = listingIdSchema.safeParse(request.params.id);
    if (!parsedId.success) {
      return sendError(reply, 400, "INVALID_LISTING_ID", "The listing ID is invalid.");
    }

    try {
      const listing = await database.listing.findUnique({
        where: { id: parsedId.data },
      });
      if (!listing) {
        return sendError(reply, 404, "LISTING_NOT_FOUND", "The listing was not found.");
      }

      await database.listing.delete({ where: { id: listing.id } });

      const storedImagePath = getSafeStoredImagePath(listing.imagePath);
      if (storedImagePath) {
        await unlink(join(uploadDirectory, storedImagePath)).catch((error: unknown) => {
          if (getFileErrorCode(error) !== "ENOENT") {
            request.log.warn({ err: error }, "Could not remove listing image");
          }
        });
      } else {
        request.log.warn({ imagePath: listing.imagePath }, "Skipped unsafe listing image path");
      }

      return reply.code(204).send();
    } catch (error) {
      request.log.error({ err: error }, "Could not delete listing");
      return sendError(reply, 500, "LISTING_DELETE_FAILED", "The listing could not be deleted.");
    }
  });
};
