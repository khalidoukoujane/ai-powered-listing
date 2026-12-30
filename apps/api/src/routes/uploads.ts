import { randomUUID } from "node:crypto";
import { mkdir, readdir, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import sharp from "sharp";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const TEMP_DIRECTORY_NAME = "temp";
const TEMP_UPLOAD_MAX_AGE_MS = 24 * 60 * 60 * 1000;

type UploadRoutesOptions = {
  uploadDirectory: string;
};

type UploadError = {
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
  return reply.code(statusCode).send({ error: { code, message } } satisfies UploadError);
}

async function removeExpiredTemporaryUploads(directory: string) {
  const now = Date.now();
  const entries = await readdir(directory, { withFileTypes: true });

  await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const path = join(directory, entry.name);
        const fileStats = await stat(path);
        if (now - fileStats.mtimeMs > TEMP_UPLOAD_MAX_AGE_MS) {
          await unlink(path);
        }
      }),
  );
}

export const uploadRoutes: FastifyPluginAsync<UploadRoutesOptions> = async (
  app,
  { uploadDirectory },
) => {
  const temporaryDirectory = join(uploadDirectory, TEMP_DIRECTORY_NAME);
  await mkdir(temporaryDirectory, { recursive: true });
  await removeExpiredTemporaryUploads(temporaryDirectory);

  app.post("/api/uploads", async (request, reply) => {
    if (!request.isMultipart()) {
      return sendError(reply, 415, "UNSUPPORTED_CONTENT_TYPE", "Send an image as multipart form data.");
    }

    let imageBuffer: Buffer | undefined;
    try {
      for await (const part of request.parts()) {
        if (part.type !== "file" || imageBuffer) {
          return sendError(reply, 400, "INVALID_UPLOAD", "Upload exactly one image file.");
        }
        imageBuffer = await part.toBuffer();
      }
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "FST_REQ_FILE_TOO_LARGE"
      ) {
        return sendError(reply, 413, "FILE_TOO_LARGE", "Image must be 5 MB or smaller.");
      }
      request.log.warn({ err: error }, "Could not read uploaded file");
      return sendError(reply, 400, "INVALID_UPLOAD", "The uploaded file could not be read.");
    }

    if (!imageBuffer?.length) {
      return sendError(reply, 400, "MISSING_FILE", "Choose an image to upload.");
    }
    if (imageBuffer.length > MAX_FILE_SIZE) {
      return sendError(reply, 413, "FILE_TOO_LARGE", "Image must be 5 MB or smaller.");
    }

    let extension: "jpg" | "png" | "webp";
    try {
      const image = sharp(imageBuffer, {
        failOn: "error",
        limitInputPixels: MAX_IMAGE_PIXELS,
      });
      const metadata = await image.metadata();
      if (
        metadata.format !== "jpeg" &&
        metadata.format !== "png" &&
        metadata.format !== "webp"
      ) {
        return sendError(
          reply,
          415,
          "UNSUPPORTED_IMAGE_TYPE",
          "Only JPEG, PNG, and WebP images are supported.",
        );
      }

      // Decode the image as well as checking its header so malformed files are rejected.
      await image.stats();
      extension = metadata.format === "jpeg" ? "jpg" : metadata.format;
    } catch {
      return sendError(
        reply,
        400,
        "INVALID_IMAGE",
        "The file is not a valid JPEG, PNG, or WebP image.",
      );
    }

    const filename = `${randomUUID()}.${extension}`;
    await writeFile(join(temporaryDirectory, filename), imageBuffer, { flag: "wx" });

    return reply.code(201).send({
      imagePath: `${TEMP_DIRECTORY_NAME}/${filename}`,
      imageUrl: `/uploads/${TEMP_DIRECTORY_NAME}/${filename}`,
    });
  });

  app.delete<{ Params: { filename: string } }>(
    "/api/uploads/:filename",
    async (request, reply) => {
      if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(request.params.filename)) {
        return sendError(reply, 400, "INVALID_UPLOAD_ID", "The upload identifier is invalid.");
      }

      try {
        await unlink(join(temporaryDirectory, request.params.filename));
        return reply.code(204).send();
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "ENOENT"
        ) {
          return sendError(reply, 404, "UPLOAD_NOT_FOUND", "The temporary upload was not found.");
        }
        throw error;
      }
    },
  );
};
