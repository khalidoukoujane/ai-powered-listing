import { z } from "zod";

const nullableProductDetail = z.string().trim().min(1).max(250).nullable();

export const productAnalysisSchema = z.object({
  brand: nullableProductDetail,
  category: z.string().trim().min(1).max(100),
  model: nullableProductDetail,
  color: nullableProductDetail,
  material: nullableProductDetail,
  visibleCondition: z.string().trim().min(1).max(500).nullable(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(2_000),
});

export type ProductAnalysis = z.infer<typeof productAnalysisSchema>;

export const analyzeImageRequestSchema = z.object({
  imagePath: z.string().regex(
    /^temp\/[0-9a-f-]{36}\.(jpg|png|webp)$/i,
    "imagePath must refer to a temporary uploaded image",
  ),
});
