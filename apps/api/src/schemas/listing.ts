import { z } from "zod";

export const createListingSchema = z.object({
  imagePath: z.string().regex(
    /^temp\/[0-9a-f-]{36}\.(jpg|png|webp)$/i,
    "imagePath must refer to a temporary uploaded image",
  ),
  brand: z.string().trim().min(1).nullable(),
  category: z.string().trim().min(1, "Category is required"),
  model: z.string().trim().min(1).nullable(),
  color: z.string().trim().min(1).nullable(),
  material: z.string().trim().min(1).nullable(),
  visibleCondition: z.string().trim().min(1).nullable(),
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
});

export const listingIdSchema = z.string().trim().min(1);

export type CreateListingInput = z.infer<typeof createListingSchema>;
