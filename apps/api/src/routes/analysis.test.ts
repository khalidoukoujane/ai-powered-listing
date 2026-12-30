import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Fastify from "fastify";
import test from "node:test";
import type { ProductAnalysis } from "../schemas/analysis.js";
import {
  GeminiServiceError,
  type ProductAnalyzer,
} from "../services/gemini.js";
import { analysisRoutes } from "./analysis.js";

const filename = "11111111-1111-4111-8111-111111111111.png";
const imagePath = `temp/${filename}`;
const analysis: ProductAnalysis = {
  brand: null,
  category: "Handbag",
  model: null,
  color: "Black",
  material: null,
  visibleCondition: null,
  title: "Black handbag",
  description: "A black handbag. Material and condition details are not clearly identifiable.",
};

async function withAnalysisApp(
  analyzer: ProductAnalyzer,
  run: (app: ReturnType<typeof Fastify>, uploadDirectory: string) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), "ai-lens-analysis-"));
  const uploadDirectory = join(root, "uploads");
  const temporaryDirectory = join(uploadDirectory, "temp");
  await mkdir(temporaryDirectory, { recursive: true });
  await writeFile(join(temporaryDirectory, filename), Buffer.from("temporary image"));

  const app = Fastify();
  await app.register(analysisRoutes, { uploadDirectory, analyzer });
  try {
    await run(app, uploadDirectory);
  } finally {
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
}

test("analysis route calls the mocked provider and returns structured data", async () => {
  await withAnalysisApp(async (image, mimeType) => {
    assert.equal(image.toString(), "temporary image");
    assert.equal(mimeType, "image/png");
    return analysis;
  }, async (app) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/analyze",
      payload: { imagePath },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), analysis);
  });
});

test("analysis failure returns a safe error and removes the temporary upload", async () => {
  await withAnalysisApp(async () => {
    throw new GeminiServiceError("Gemini is rate-limiting requests.", 429, "AI_RATE_LIMITED");
  }, async (app, uploadDirectory) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/analyze",
      payload: { imagePath },
    });

    assert.equal(response.statusCode, 429);
    assert.equal(response.json().error.code, "AI_RATE_LIMITED");
    await assert.rejects(access(join(uploadDirectory, imagePath)));
  });
});

test("analysis route rejects paths that are not temporary upload identifiers", async () => {
  await withAnalysisApp(async () => analysis, async (app) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/analyze",
      payload: { imagePath: "temp/../../.env" },
    });

    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, "INVALID_REQUEST");
  });
});
