import { z } from "zod";

const optionalDetail = z.string().trim().min(1).max(250).nullable();

export const createListingSchema = z.object({
  imagePath: z.string().regex(
    /^temp\/[0-9a-f-]{36}\.(jpg|png|webp)$/i,
    "imagePath must refer to a temporary uploaded image",
  ),
  brand: optionalDetail,
  category: z.string().trim().min(1, "Category is required").max(100),
  model: optionalDetail,
  color: optionalDetail,
  material: optionalDetail,
  visibleCondition: z.string().trim().min(1).max(500).nullable(),
  title: z.string().trim().min(1, "Title is required").max(160),
  description: z.string().trim().min(1, "Description is required").max(2_000),
});

export const listingIdSchema = z.string().trim().min(1);

export type CreateListingInput = z.infer<typeof createListingSchema>;
