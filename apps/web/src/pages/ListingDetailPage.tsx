import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { SiteFooter, SiteHeader } from "../components/SiteChrome";
import type { Listing } from "../types/listing";

async function apiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? "The request could not be completed.";
  } catch {
    return "The request could not be completed.";
  }
}

export function ListingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const justSaved = Boolean((location.state as { justSaved?: boolean } | null)?.justSaved);
  const [listing, setListing] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError("Listing ID is missing.");
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    fetch(`/api/listings/${encodeURIComponent(id)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(await apiError(response));
        return (await response.json()) as Listing;
      })
      .then((result) => {
        if (isCurrent) setListing(result);
      })
      .catch((requestError: unknown) => {
        if (isCurrent) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "The listing could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [id]);

  async function deleteListing() {
    if (!id || isDeleting) return;
    if (!window.confirm("Delete this saved listing and its image?")) return;
    setIsDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/listings/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setError(await apiError(response));
        return;
      }
      navigate("/listings");
    } catch {
      setError("Could not connect to the listing service. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-10">
      <SiteHeader />
      <section className="flex-1 py-12 sm:py-16">
        <Link
          to="/listings"
          className="text-xs uppercase tracking-[0.16em] text-stone-500 hover:text-stone-900"
        >
          ← Back to saved listings
        </Link>
        {isLoading && (
          <p className="mt-10 inline-flex items-center gap-2 text-sm text-stone-500" role="status">
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-400 border-r-transparent"
            />
            Loading listing…
          </p>
        )}
        {error && (
          <p className="mt-8 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        {listing && (
          <div className="soft-enter mt-8 grid gap-8 md:grid-cols-[1fr_0.9fr]">
            {justSaved && (
              <p
                className="soft-enter flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 md:col-span-2"
                role="status"
                aria-live="polite"
              >
                <span aria-hidden="true">✓</span>
                Draft saved. It is ready for your review and has not been published.
              </p>
            )}
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="aspect-[4/3] w-full bg-stone-100 object-contain"
            />
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
                {listing.status} · {new Date(listing.createdAt).toLocaleDateString()}
              </p>
              <h1 className="mt-3 font-serif text-4xl leading-tight text-stone-900">
                {listing.title}
              </h1>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-stone-700">
                {listing.description}
              </p>
              <dl className="mt-8 divide-y divide-stone-200 border-y border-stone-200">
                {[
                  ["Brand", listing.brand],
                  ["Category", listing.category],
                  ["Model", listing.model],
                  ["Color", listing.color],
                  ["Material", listing.material],
                  ["Visible condition", listing.visibleCondition],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-3 text-sm">
                    <dt className="text-stone-500">{label}</dt>
                    <dd className="text-right text-stone-800">{value || "Not identified"}</dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void deleteListing()}
                aria-busy={isDeleting}
                className="mt-8 border border-red-800 px-4 py-3 text-xs uppercase tracking-[0.14em] text-red-800 transition duration-200 hover:bg-red-50 active:scale-[0.99] disabled:opacity-50"
              >
                {isDeleting ? "Deleting…" : "Delete listing"}
              </button>
            </div>
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}
