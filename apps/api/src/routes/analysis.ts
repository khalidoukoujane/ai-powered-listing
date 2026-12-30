import { readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import { analyzeImageRequestSchema } from "../schemas/analysis.js";
import {
  analyzeProductImage,
  GeminiServiceError,
  type ProductAnalyzer,
  type SupportedImageMimeType,
} from "../services/gemini.js";

type AnalysisRoutesOptions = {
  uploadDirectory: string;
  analyzer?: ProductAnalyzer;
};

function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
) {
  return reply.code(statusCode).send({ error: { code, message } });
}

const MIME_BY_EXTENSION: Record<string, SupportedImageMimeType> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const analysisRoutes: FastifyPluginAsync<AnalysisRoutesOptions> = async (
  app,
  { uploadDirectory, analyzer = analyzeProductImage },
) => {
  app.post("/api/ai/analyze", async (request, reply) => {
    const body = analyzeImageRequestSchema.safeParse(request.body);
    if (!body.success) {
      return sendError(
        reply,
        400,
        "INVALID_REQUEST",
        "Provide the imagePath returned by a successful upload.",
      );
    }

    const filename = body.data.imagePath.split("/").at(-1);
    if (!filename) {
      return sendError(reply, 400, "INVALID_REQUEST", "The uploaded image path is invalid.");
    }
    const extension = filename.split(".").at(-1)?.toLowerCase() ?? "";
    const mimeType = MIME_BY_EXTENSION[extension];
    if (!mimeType) {
      return sendError(reply, 415, "UNSUPPORTED_IMAGE_TYPE", "The image type is not supported.");
    }

    const imageFile = join(uploadDirectory, "temp", filename);
    let image: Buffer;
    try {
      image = await readFile(imageFile);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return sendError(reply, 404, "UPLOAD_NOT_FOUND", "The temporary upload was not found.");
      }
      request.log.error({ err: error }, "Could not read temporary image");
      return sendError(reply, 500, "IMAGE_READ_FAILED", "The uploaded image could not be read.");
    }

    try {
      return await analyzer(image, mimeType);
    } catch (error) {
      await unlink(imageFile).catch((cleanupError) => {
        request.log.warn({ err: cleanupError }, "Could not remove failed temporary upload");
      });

      if (error instanceof GeminiServiceError) {
        return sendError(reply, error.statusCode, error.code, error.message);
      }
      if (error instanceof z.ZodError) {
        request.log.warn({ err: error }, "Invalid AI analysis response");
        return sendError(
          reply,
          502,
          "INVALID_AI_RESPONSE",
          "The AI returned an invalid response. Please try again.",
        );
      }

      request.log.error({ err: error }, "AI image analysis failed");
      return sendError(
        reply,
        502,
        "AI_ANALYSIS_FAILED",
        "The image could not be analyzed. Please try again.",
      );
    }
  });
};
