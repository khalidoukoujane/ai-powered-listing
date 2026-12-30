import { GoogleGenAI, Type } from "@google/genai";
import {
  productAnalysisSchema,
  type ProductAnalysis,
} from "../schemas/analysis.js";

const GEMINI_MODEL = "gemini-3.6-flash";

const productResponseSchema = {
  type: Type.OBJECT,
  properties: {
    brand: {
      type: Type.STRING,
      nullable: true,
      description: "Brand only when clearly visible or identifiable; otherwise null.",
    },
    category: {
      type: Type.STRING,
      description: "Visible product category, or Unknown when it cannot be identified.",
    },
    model: {
      type: Type.STRING,
      nullable: true,
      description: "Product model only when clearly identifiable; otherwise null.",
    },
    color: {
      type: Type.STRING,
      nullable: true,
      description: "Visible color, or null when unclear.",
    },
    material: {
      type: Type.STRING,
      nullable: true,
      description: "Material only when it can be identified from visible evidence; otherwise null.",
    },
    visibleCondition: {
      type: Type.STRING,
      nullable: true,
      description: "Condition observations based only on visible details; otherwise null.",
    },
    title: {
      type: Type.STRING,
      description: "Concise listing title using only supported details.",
    },
    description: {
      type: Type.STRING,
      description: "Polished seller-ready listing copy using only visible, supported details.",
    },
  },
  required: [
    "brand",
    "category",
    "model",
    "color",
    "material",
    "visibleCondition",
    "title",
    "description",
  ],
};

const ANALYSIS_PROMPT = `Analyze the product shown in the image for a resale listing.

Rules:
- Report visual observations only, not assumptions. Describe only details supported by the image. Never invent specifications, materials, dimensions, age, or product identifiers.
- Use null for brand, model, color, material, or visible condition when the detail is not clearly identifiable.
- Identify a brand only from clearly visible branding; do not infer a brand or model from resemblance alone.
- Use "Unknown" for category only if the product category itself cannot be determined.
- Condition observations must be limited to visible wear or damage; do not infer how the item was used or cared for.
- Never claim that an item is authentic or counterfeit, and do not imply authenticity.
- Write the title and description as public-facing seller listing copy, not as an image-analysis report.
- Do not say "the image shows", "I can see", or narrate the act of looking at the photo.
- Make the description concise, polished, and inviting in a restrained luxury-resale tone. Use two to four natural sentences and lead with the item and its clearly visible attributes.
- Mention visible wear honestly, but do not call an item "excellent", "like new", or similar unless the image clearly supports that assessment.
- Use appealing wording without hype or unsupported claims about quality, functionality, rarity, provenance, or performance. Omit unknown details rather than filling them with guesses.
- Keep the title concise and factual, using only supported details.
- Return only the requested structured JSON.`;

export type SupportedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

export type GeminiTextProvider = (input: {
  image: Buffer;
  mimeType: SupportedImageMimeType;
}) => Promise<string>;
export type ProductAnalyzer = (
  image: Buffer,
  mimeType: SupportedImageMimeType,
) => Promise<ProductAnalysis>;

export class GeminiServiceError extends Error {
  constructor(
    message: string,
    readonly statusCode: 429 | 502 | 503,
    readonly code: string,
  ) {
    super(message);
    this.name = "GeminiServiceError";
  }
}

function responseError() {
  return new GeminiServiceError(
    "The AI returned an invalid response. Please try analyzing the image again.",
    502,
    "INVALID_AI_RESPONSE",
  );
}

export function createProductAnalyzer(provider: GeminiTextProvider): ProductAnalyzer {
  return async (
    image: Buffer,
    mimeType: SupportedImageMimeType,
  ): Promise<ProductAnalysis> => {
    let text: string;
    try {
      text = await provider({ image, mimeType });
    } catch (error) {
      if (error instanceof GeminiServiceError) throw error;
      throw new GeminiServiceError(
        "The AI analysis service could not complete the request. Please try again.",
        502,
        "AI_PROVIDER_ERROR",
      );
    }

    let candidate: unknown;
    try {
      candidate = JSON.parse(text);
    } catch {
      throw responseError();
    }

    const result = productAnalysisSchema.safeParse(candidate);
    if (!result.success) throw responseError();
    return result.data;
  };
}

function getProviderStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }
  return typeof error.status === "number" ? error.status : undefined;
}

const generateGeminiText: GeminiTextProvider = async ({ image, mimeType }) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      "AI analysis is not configured. Add GEMINI_API_KEY to the API environment.",
      503,
      "AI_NOT_CONFIGURED",
    );
  }

  const client = new GoogleGenAI({ apiKey });
  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { text: ANALYSIS_PROMPT },
            {
              inlineData: {
                mimeType,
                data: image.toString("base64"),
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: productResponseSchema,
        temperature: 0.2,
      },
    });

    if (!response.text) throw responseError();
    return response.text;
  } catch (error) {
    if (error instanceof GeminiServiceError) throw error;
    const status = getProviderStatus(error);
    if (status === 429) {
      throw new GeminiServiceError(
        "Gemini is rate-limiting requests. Please wait a moment and try again.",
        429,
        "AI_RATE_LIMITED",
      );
    }
    if (status === 503 || status === 504) {
      throw new GeminiServiceError(
        "Gemini is temporarily unavailable. Please try again shortly.",
        503,
        "AI_PROVIDER_UNAVAILABLE",
      );
    }
    throw new GeminiServiceError(
      "Gemini could not analyze this image. Please try again.",
      502,
      "AI_PROVIDER_ERROR",
    );
  }
};

export const analyzeProductImage = createProductAnalyzer(generateGeminiText);
