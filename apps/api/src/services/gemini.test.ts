import assert from "node:assert/strict";
import test from "node:test";
import {
  createProductAnalyzer,
  GeminiServiceError,
} from "./gemini.js";
import type { ProductAnalysis } from "../schemas/analysis.js";

const validAnalysis: ProductAnalysis = {
  brand: null,
  category: "Shoulder bag",
  model: null,
  color: "Brown",
  material: null,
  visibleCondition: "Light scuffing is visible near one corner.",
  title: "Brown shoulder bag",
  description: "A brown shoulder bag with light visible scuffing near one corner.",
};

test("validates and returns Gemini JSON using a mocked provider", async () => {
  let receivedImage: Buffer | undefined;
  let receivedMimeType: string | undefined;
  const analyze = createProductAnalyzer(async ({ image, mimeType }) => {
    receivedImage = image;
    receivedMimeType = mimeType;
    return JSON.stringify(validAnalysis);
  });
  const image = Buffer.from("mock-image");

  const result = await analyze(image, "image/png");

  assert.deepEqual(result, validAnalysis);
  assert.equal(receivedImage, image);
  assert.equal(receivedMimeType, "image/png");
});

test("rejects malformed or incomplete Gemini output", async () => {
  const malformedJson = createProductAnalyzer(async () => "not JSON");
  await assert.rejects(malformedJson(Buffer.from("image"), "image/jpeg"), {
    code: "INVALID_AI_RESPONSE",
  });

  const incompleteJson = createProductAnalyzer(async () =>
    JSON.stringify({ title: "A product" }),
  );
  await assert.rejects(incompleteJson(Buffer.from("image"), "image/jpeg"), {
    code: "INVALID_AI_RESPONSE",
  });
});

test("preserves provider rate-limit errors", async () => {
  const rateLimit = new GeminiServiceError("Try again later.", 429, "AI_RATE_LIMITED");
  const analyze = createProductAnalyzer(async () => {
    throw rateLimit;
  });

  await assert.rejects(
    analyze(Buffer.from("image"), "image/webp"),
    (error: unknown) => error === rateLimit,
  );
});
