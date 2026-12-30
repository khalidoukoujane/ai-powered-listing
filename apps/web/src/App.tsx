import { useEffect, useRef, useState } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { SiteFooter, SiteHeader } from "./components/SiteChrome";
import { ListingDetailPage } from "./pages/ListingDetailPage";
import { SavedListingsPage } from "./pages/SavedListingsPage";
import type { Listing, ProductAnalysis } from "./types/listing";

type HealthResponse = {
  status: string;
  service: string;
};

type UploadedImage = {
  imagePath: string;
  imageUrl: string;
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const EXTENSION_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const DEMO_IMAGES = [
  {
    label: "Shoulder bag",
    filename: "demo-shoulder-bag.png",
    path: "/demo/shoulder-bag.png",
    analysis: {
      brand: null,
      category: "Shoulder bag",
      model: null,
      color: "Dark brown",
      material: null,
      visibleCondition: null,
      title: "Sample dark-brown shoulder bag",
      description:
        "A structured dark-brown shoulder bag with a top handle and front clasp. This is a synthetic demo illustration, not a real product listing.",
    },
  },
  {
    label: "Loafers",
    filename: "demo-black-loafers.png",
    path: "/demo/black-loafers.png",
    analysis: {
      brand: null,
      category: "Loafers",
      model: null,
      color: "Black",
      material: null,
      visibleCondition: null,
      title: "Sample pair of black loafers",
      description:
        "A pair of black loafers with a clean, understated shape and visible strap details. This is a synthetic demo illustration, not a real product listing.",
    },
  },
  {
    label: "Patterned scarf",
    filename: "demo-patterned-scarf.png",
    path: "/demo/patterned-scarf.png",
    analysis: {
      brand: null,
      category: "Scarf",
      model: null,
      color: "Sage, cream, and rust",
      material: null,
      visibleCondition: null,
      title: "Sample geometric-pattern scarf",
      description:
        "A folded scarf illustration with an original geometric pattern in sage, cream, and rust. Fabric content is not verified; this is not a real product listing.",
    },
  },
];

function validateImageMetadata(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const expectedMime = EXTENSION_MIME[extension];

  if (!expectedMime) {
    return "Choose a JPEG, PNG, or WebP image.";
  }
  if (file.size === 0) {
    return "That file is empty. Choose another image.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Image must be 5 MB or smaller.";
  }
  if (file.type && file.type.toLowerCase() !== expectedMime) {
    return "The file extension and image type do not match.";
  }
  return null;
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

async function decodeImage(file: File): Promise<boolean> {
  try {
    const image = await createImageBitmap(file);
    const isValid = image.width > 0 && image.height > 0;
    image.close();
    return isValid;
  } catch {
    return false;
  }
}

async function getApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? "The request could not be completed.";
  } catch {
    return "The request could not be completed.";
  }
}

function CreateListingPage() {
  const navigate = useNavigate();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ProductAnalysis | null>(null);
  const [demoAnalysis, setDemoAnalysis] = useState<ProductAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    fetch("/api/health")
      .then((response) => {
        if (!response.ok) throw new Error("API health check failed");
        return response.json() as Promise<HealthResponse>;
      })
      .then(setHealth)
      .catch(() => setApiError("Could not connect to the API."));
  }, []);

  async function deleteTemporaryUpload(image: UploadedImage) {
    const filename = image.imagePath.split("/").pop();
    if (!filename) return;
    try {
      await fetch(`/api/uploads/${encodeURIComponent(filename)}`, { method: "DELETE" });
    } catch {
      // The server also removes expired temporary uploads when it starts.
    }
  }

  async function chooseFile(file?: File, sampleAnalysis?: ProductAnalysis) {
    if (!file || isValidating || isUploading || isAnalyzing || isSaving) return;
    setUploadError(null);
    setSaveError(null);
    setAnalysis(null);
    setDemoAnalysis(null);
    setAnalysisError(null);
    if (uploadedImage) void deleteTemporaryUpload(uploadedImage);
    setUploadedImage(null);
    setSelectedFile(null);

    const metadataError = validateImageMetadata(file);
    if (metadataError) {
      setUploadError(metadataError);
      return;
    }

    setIsValidating(true);
    const decoded = await decodeImage(file);
    setIsValidating(false);
    if (!decoded) {
      setUploadError("This file could not be opened as an image. Choose a valid image.");
      return;
    }

    setSelectedFile(file);
    setDemoAnalysis(sampleAnalysis ?? null);
  }

  async function chooseDemoImage(demo: (typeof DEMO_IMAGES)[number]) {
    if (isLoadingDemo || isValidating || isUploading || isAnalyzing || isSaving) return;
    setIsLoadingDemo(true);
    try {
      const response = await fetch(demo.path);
      if (!response.ok) throw new Error("Demo image could not be loaded.");
      const image = await response.blob();
      await chooseFile(
        new File([image], demo.filename, { type: "image/png" }),
        demo.analysis,
      );
    } catch {
      setUploadError("Could not load this sample image. Please try again.");
    } finally {
      setIsLoadingDemo(false);
    }
  }

  async function uploadSelectedImage() {
    if (!selectedFile || uploadedImage) return;
    setIsUploading(true);
    setUploadError(null);
    setSaveError(null);
    setAnalysis(null);
    setAnalysisError(null);

    const formData = new FormData();
    formData.append("image", selectedFile);

    try {
      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        setUploadError(await getApiError(response));
        return;
      }
      const uploaded = (await response.json()) as UploadedImage;
      setUploadedImage(uploaded);
      if (demoAnalysis) setAnalysis(demoAnalysis);
    } catch {
      setUploadError("Could not connect to the upload service. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  async function analyzeUploadedImage() {
    if (!uploadedImage || isAnalyzing || isSaving) return;
    setIsAnalyzing(true);
    setAnalysis(null);
    setAnalysisError(null);
    setSaveError(null);

    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imagePath: uploadedImage.imagePath }),
      });
      if (!response.ok) {
        setAnalysisError(await getApiError(response));
        // Failed analyses remove the temporary server file; let the seller re-upload.
        setUploadedImage(null);
        return;
      }
      setAnalysis((await response.json()) as ProductAnalysis);
    } catch {
      setAnalysisError("Could not connect to the AI service. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function updateAnalysisField<Key extends keyof ProductAnalysis>(
    key: Key,
    value: ProductAnalysis[Key],
  ) {
    setAnalysis((current) => (current ? { ...current, [key]: value } : current));
    setSaveError(null);
  }

  async function saveListing() {
    if (!analysis || !uploadedImage || isSaving) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imagePath: uploadedImage.imagePath,
          ...analysis,
        }),
      });
      if (!response.ok) {
        setSaveError(await getApiError(response));
        return;
      }
      const listing = (await response.json()) as Listing;
      navigate(`/listings/${listing.id}`, { state: { justSaved: true } });
    } catch {
      setSaveError("Could not connect to the listing service. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function removeSelectedImage() {
    if (uploadedImage) void deleteTemporaryUpload(uploadedImage);
    setSelectedFile(null);
    setUploadedImage(null);
    setUploadError(null);
    setAnalysis(null);
    setDemoAnalysis(null);
    setAnalysisError(null);
    setSaveError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const currentPreview = uploadedImage?.imageUrl ?? previewUrl;
  const activeStep = analysis ? 3 : uploadedImage ? 2 : selectedFile ? 1 : 0;
  const steps = ["Choose photo", "Analyze", "Review draft"];

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-10">
      <SiteHeader />
      <section className="grid flex-1 gap-12 py-12 md:grid-cols-[1fr_0.9fr] md:items-center md:py-20">
        <div>
          <p className="mb-5 text-xs uppercase tracking-[0.25em] text-stone-500">
            A considered way to list
          </p>
          <h1 className="max-w-2xl font-serif text-5xl leading-tight text-stone-900 sm:text-7xl">
            Your pieces,
            <br />
            presented beautifully.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-stone-600">
            Begin with a clear photograph of the piece you would like to list.
          </p>
          <div className="mt-8">
          <span
            className={`inline-flex items-center gap-2 text-sm ${
              health ? "text-emerald-800" : apiError ? "text-red-800" : "text-stone-500"
            }`}
            role="status"
            aria-live="polite"
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            {health ? "Upload service connected" : apiError ?? "Connecting to API…"}
          </span>
          </div>
        </div>

        <div className="rounded-sm border border-stone-300 bg-white/70 p-4 transition-shadow duration-300 hover:shadow-sm sm:p-6">
          <ol
            aria-label="Listing progress"
            className="mb-5 grid grid-cols-3 border-b border-stone-200 pb-4"
          >
            {steps.map((step, index) => {
              const complete = index < activeStep;
              const active = index === activeStep;
              return (
                <li
                  key={step}
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-2 text-[10px] uppercase tracking-[0.1em] transition-colors duration-200 sm:text-xs ${
                    active
                      ? "font-medium text-stone-900"
                      : complete
                        ? "text-emerald-800"
                        : "text-stone-400"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                      active
                        ? "border-stone-900 bg-stone-900 text-white"
                        : complete
                          ? "border-emerald-800"
                          : "border-stone-300"
                    }`}
                  >
                    {complete ? "✓" : index + 1}
                  </span>
                  <span className="leading-tight">{step}</span>
                </li>
              );
            })}
          </ol>
          {currentPreview ? (
            <div key={currentPreview} className="soft-enter relative">
              <img
                src={currentPreview}
                alt={selectedFile ? `Preview of ${selectedFile.name}` : "Selected product"}
                className="aspect-[4/3] w-full bg-stone-100 object-contain"
              />
              <div className="absolute right-3 top-3 flex gap-2">
                <button
                  type="button"
                  disabled={isUploading || isValidating || isAnalyzing || isSaving}
                  onClick={() => inputRef.current?.click()}
                  className="bg-white/95 px-3 py-2 text-xs uppercase tracking-wider text-stone-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0 disabled:opacity-60"
                >
                  Replace
                </button>
                <button
                  type="button"
                  disabled={isUploading || isValidating || isAnalyzing || isSaving}
                  onClick={removeSelectedImage}
                  className="bg-white/95 px-3 py-2 text-xs uppercase tracking-wider text-stone-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0 disabled:opacity-60"
                >
                  Remove
                </button>
              </div>
              <p className="mt-3 truncate text-sm text-stone-600">
                {selectedFile?.name}
                {uploadedImage && (
                  <span className="ml-2 text-emerald-800">· Uploaded and ready</span>
                )}
              </p>
            </div>
          ) : (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                void chooseFile(event.dataTransfer.files[0]);
              }}
              className={`flex min-h-72 flex-col items-center justify-center border border-dashed px-6 py-10 text-center transition-colors duration-200 ${
                isDragging
                  ? "border-stone-900 bg-stone-100"
                  : "border-stone-300 bg-stone-50/60"
              }`}
            >
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-stone-300 text-xl text-stone-500">
                +
              </span>
              <p className="font-serif text-xl text-stone-800">Add a product photo</p>
              <p className="mt-2 text-sm text-stone-500">
                JPEG, PNG, or WebP · up to 5 MB
              </p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-6 border border-stone-800 px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-stone-800 transition hover:bg-stone-900 hover:text-white"
              >
                Choose image
              </button>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            className="sr-only"
            onChange={(event) => {
              void chooseFile(event.target.files?.[0]);
              event.currentTarget.value = "";
            }}
          />

          {!currentPreview && (
            <div className="mt-6">
              <p className="text-xs uppercase tracking-[0.14em] text-stone-500">
                Try a sample illustration
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {DEMO_IMAGES.map((demo) => (
                  <button
                    key={demo.path}
                    type="button"
                    disabled={isLoadingDemo || isValidating || isUploading}
                    onClick={() => void chooseDemoImage(demo)}
                    className="min-w-0 border border-stone-200 bg-white p-1 text-left transition duration-200 hover:-translate-y-0.5 hover:border-stone-500 hover:shadow-sm active:translate-y-0 disabled:opacity-50"
                  >
                    <img
                      src={demo.path}
                      alt=""
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <span className="block truncate px-1 py-2 text-[10px] text-stone-600">
                      {demo.label}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-4 text-stone-500">
                Synthetic illustrations, not real product photographs.
              </p>
            </div>
          )}

          <p className="sr-only" role="status" aria-live="polite">
            {isValidating
              ? "Checking image."
              : isLoadingDemo
                ? "Loading sample illustration."
                : isUploading
                  ? "Uploading image."
                  : uploadedImage
                    ? "Image uploaded and ready."
                    : ""}
          </p>
          {uploadError && (
            <p className="mt-4 text-sm text-red-800" role="alert">
              {uploadError}
            </p>
          )}
          <button
            type="button"
            disabled={!selectedFile || isValidating || isUploading || Boolean(uploadedImage)}
            onClick={() => void uploadSelectedImage()}
            aria-busy={isValidating || isUploading}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 bg-stone-900 px-5 py-4 text-xs font-medium uppercase tracking-[0.18em] text-white transition duration-200 hover:bg-stone-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            {(isValidating || isUploading) && <Spinner />}
            {isValidating
              ? "Checking image…"
              : isUploading
                ? "Uploading…"
                : uploadedImage
                  ? "Image uploaded"
                  : "Upload image"}
          </button>
          {uploadedImage && !analysis && (
            <button
              type="button"
              disabled={isAnalyzing || isSaving}
              onClick={() => void analyzeUploadedImage()}
              aria-busy={isAnalyzing}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-stone-800 px-5 py-4 text-xs font-medium uppercase tracking-[0.18em] text-stone-800 transition duration-200 hover:bg-stone-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing && <Spinner />}
              {isAnalyzing ? "Analyzing image…" : "Analyze image"}
            </button>
          )}
          <p className="sr-only" role="status" aria-live="polite">
            {isAnalyzing ? "Analyzing image." : analysis ? "Analysis is ready to review." : ""}
          </p>
          {analysisError && (
            <p className="mt-4 text-sm text-red-800" role="alert">
              {analysisError}
            </p>
          )}
        </div>
      </section>
      {isAnalyzing && !analysis && (
        <section
          className="soft-enter mb-12 border-t border-stone-300 pt-8"
          aria-labelledby="analysis-loading-heading"
          aria-busy="true"
        >
          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
              Listing draft
            </p>
            <h2
              id="analysis-loading-heading"
              className="mt-2 font-serif text-3xl text-stone-900"
            >
              Preparing your listing draft
            </h2>
            <p className="mt-2 text-sm text-stone-600" role="status" aria-live="polite">
              Analyzing the product and drafting seller-ready details…
            </p>
          </div>
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1fr]">
            {currentPreview && (
              <img
                src={currentPreview}
                alt="Product being analyzed"
                className="aspect-[4/3] w-full bg-stone-100 object-contain"
              />
            )}
            <div className="grid content-start gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="h-3 w-12 animate-pulse rounded bg-stone-200" />
                <div className="h-11 animate-pulse rounded-sm border border-stone-200 bg-stone-100" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-16 animate-pulse rounded bg-stone-200" />
                <div className="h-11 animate-pulse rounded-sm border border-stone-200 bg-stone-100" />
              </div>
              {["Brand", "Color", "Material", "Condition"].map((label) => (
                <div key={label} className="space-y-2">
                  <div className="h-3 w-14 animate-pulse rounded bg-stone-200" />
                  <div className="h-11 animate-pulse rounded-sm border border-stone-200 bg-stone-100" />
                </div>
              ))}
              <div className="space-y-2 sm:col-span-2">
                <div className="h-3 w-20 animate-pulse rounded bg-stone-200" />
                <div className="h-32 animate-pulse rounded-sm border border-stone-200 bg-stone-100" />
              </div>
              <div className="h-14 animate-pulse rounded-sm bg-stone-300 sm:col-span-2" />
            </div>
          </div>
        </section>
      )}
      {analysis && (
        <section
          key="listing-draft"
          className="soft-enter mb-12 border-t border-stone-300 pt-8"
          aria-labelledby="analysis-heading"
          aria-busy={isSaving}
        >
          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
              Listing draft
            </p>
            <h2 id="analysis-heading" className="mt-2 font-serif text-3xl text-stone-900">
              Review and edit
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Check every detail against the product. Nothing is published automatically.
            </p>
            {demoAnalysis && (
              <p className="mt-3 border-l-2 border-stone-400 pl-3 text-xs leading-5 text-stone-600">
                Sample analysis loaded locally—Gemini was not called. Saving this draft still uses
                the real database.
              </p>
            )}
          </div>
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1fr]">
            {currentPreview && (
              <img
                src={currentPreview}
                alt="Product image being used for this listing"
                className="aspect-[4/3] w-full bg-stone-100 object-contain"
              />
            )}
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void saveListing();
              }}
            >
              <label className="grid gap-2 text-xs uppercase tracking-[0.12em] text-stone-600">
                Title
                <input
                  required
                  maxLength={160}
                  value={analysis.title}
                  onChange={(event) => updateAnalysisField("title", event.target.value)}
                  className="border border-stone-300 bg-white px-3 py-3 text-sm normal-case tracking-normal text-stone-900 outline-none focus:border-stone-700"
                />
              </label>
              <label className="grid gap-2 text-xs uppercase tracking-[0.12em] text-stone-600">
                Category
                <input
                  required
                  maxLength={100}
                  value={analysis.category}
                  onChange={(event) => updateAnalysisField("category", event.target.value)}
                  className="border border-stone-300 bg-white px-3 py-3 text-sm normal-case tracking-normal text-stone-900 outline-none focus:border-stone-700"
                />
              </label>
              {(
                [
                  ["brand", "Brand"],
                  ["model", "Model"],
                  ["color", "Color"],
                  ["material", "Material"],
                  ["visibleCondition", "Visible condition"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="grid gap-2 text-xs uppercase tracking-[0.12em] text-stone-600"
                >
                  {label}
                  <input
                    maxLength={
                      key === "visibleCondition"
                        ? 500
                        : 250
                    }
                    value={analysis[key] ?? ""}
                    onChange={(event) =>
                      updateAnalysisField(key, event.target.value.trim() ? event.target.value : null)
                    }
                    placeholder="Not identified"
                    className="border border-stone-300 bg-white px-3 py-3 text-sm normal-case tracking-normal text-stone-900 outline-none placeholder:text-stone-400 focus:border-stone-700"
                  />
                </label>
              ))}
              <label className="grid gap-2 text-xs uppercase tracking-[0.12em] text-stone-600 sm:col-span-2">
                Description
                <textarea
                  required
                  maxLength={2_000}
                  rows={5}
                  value={analysis.description}
                  onChange={(event) => updateAnalysisField("description", event.target.value)}
                  className="resize-y border border-stone-300 bg-white px-3 py-3 text-sm normal-case leading-6 tracking-normal text-stone-900 outline-none focus:border-stone-700"
                />
              </label>
              {saveError && (
                <p className="text-sm text-red-800 sm:col-span-2" role="alert">
                  {saveError}
                </p>
              )}
              <button
                type="submit"
                aria-busy={isSaving}
                disabled={
                  isSaving ||
                  !analysis.title.trim() ||
                  !analysis.category.trim() ||
                  !analysis.description.trim()
                }
                className="inline-flex items-center justify-center gap-2 bg-stone-900 px-5 py-4 text-xs font-medium uppercase tracking-[0.18em] text-white transition duration-200 hover:bg-stone-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-300 sm:col-span-2"
              >
                {isSaving && <Spinner />}
                {isSaving ? "Saving draft…" : "Save listing draft"}
              </button>
              <p className="sr-only" role="status" aria-live="polite">
                {isSaving ? "Saving listing draft." : ""}
              </p>
            </form>
          </div>
        </section>
      )}
      <SiteFooter />
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CreateListingPage />} />
      <Route path="/listings" element={<SavedListingsPage />} />
      <Route path="/listings/:id" element={<ListingDetailPage />} />
      <Route path="*" element={<CreateListingPage />} />
    </Routes>
  );
}
