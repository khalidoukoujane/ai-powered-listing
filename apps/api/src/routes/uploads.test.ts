import assert from "node:assert/strict";
import { access, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import sharp from "sharp";
import test from "node:test";
import { uploadRoutes } from "./uploads.js";

async function withUploadServer(run: (baseUrl: string, directory: string) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), "ai-lens-uploads-"));
  const app = Fastify();
  await app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  });
  await app.register(uploadRoutes, { uploadDirectory: directory });
  try {
    await app.listen({ host: "127.0.0.1", port: 0 });
    const address = app.server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`, directory);
  } finally {
    await app.close();
    await rm(directory, { recursive: true, force: true });
  }
}

async function submitImage(baseUrl: string, bytes: Buffer, filename: string, mimeType: string) {
  const form = new FormData();
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  form.append("image", new Blob([safeBytes.buffer], { type: mimeType }), filename);
  return fetch(`${baseUrl}/api/uploads`, { method: "POST", body: form });
}

test("accepts JPEG, PNG, and WebP and stores each temporary image", async () => {
  await withUploadServer(async (baseUrl, directory) => {
    const baseImage = sharp({
      create: { width: 3, height: 3, channels: 3, background: "#b49c80" },
    });
    const formats = [
      { bytes: await baseImage.clone().jpeg().toBuffer(), filename: "item.jpg", mime: "image/jpeg", ext: ".jpg" },
      { bytes: await baseImage.clone().png().toBuffer(), filename: "item.png", mime: "image/png", ext: ".png" },
      { bytes: await baseImage.clone().webp().toBuffer(), filename: "item.webp", mime: "image/webp", ext: ".webp" },
    ];

    for (const image of formats) {
      const response = await submitImage(baseUrl, image.bytes, image.filename, image.mime);
      assert.equal(response.status, 201);
      const result = (await response.json()) as { imagePath: string; imageUrl: string };
      assert.match(result.imagePath, new RegExp(`${image.ext.replace(".", "\\.")}$`));
      await access(join(directory, result.imagePath));
    }
    assert.equal((await readdir(join(directory, "temp"))).length, 3);
  });
});

test("rejects malformed image data and files larger than 5 MB", async () => {
  await withUploadServer(async (baseUrl, directory) => {
    const invalid = await submitImage(
      baseUrl,
      Buffer.from("not really an image"),
      "fake.png",
      "image/png",
    );
    assert.equal(invalid.status, 400);

    const oversized = await submitImage(
      baseUrl,
      Buffer.alloc(5 * 1024 * 1024 + 1),
      "large.png",
      "image/png",
    );
    assert.equal(oversized.status, 413);
    assert.equal((await readdir(join(directory, "temp"))).length, 0);
  });
});

test("rejects image formats outside JPEG, PNG, and WebP", async () => {
  await withUploadServer(async (baseUrl, directory) => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2"/></svg>',
    );
    const response = await submitImage(baseUrl, svg, "vector.svg", "image/svg+xml");
    assert.equal(response.status, 415);
    assert.equal((await readdir(join(directory, "temp"))).length, 0);
  });
});

test("rejects non-multipart upload requests", async () => {
  await withUploadServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/uploads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: "not multipart" }),
    });
    assert.equal(response.status, 415);
  });
});
