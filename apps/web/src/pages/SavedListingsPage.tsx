import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SiteFooter, SiteHeader } from "../components/SiteChrome";
import type { Listing } from "../types/listing";

export function SavedListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    fetch("/api/listings")
      .then(async (response) => {
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as
            | { error?: { message?: string } }
            | null;
          throw new Error(body?.error?.message ?? "Saved listings could not be loaded.");
        }
        return (await response.json()) as Listing[];
      })
      .then((result) => {
        if (isCurrent) setListings(result);
      })
      .catch((requestError: unknown) => {
        if (isCurrent) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Saved listings could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-10">
      <SiteHeader />
      <section className="flex-1 py-12 sm:py-16">
        <p className="text-xs uppercase tracking-[0.22em] text-stone-500">Your workspace</p>
        <h1 className="mt-3 font-serif text-4xl text-stone-900 sm:text-5xl">Saved listings</h1>
        <p className="mt-3 text-sm text-stone-600">
          Drafts you have saved for review.
        </p>

        {isLoading && (
          <p className="mt-10 inline-flex items-center gap-2 text-sm text-stone-500" role="status">
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-400 border-r-transparent"
            />
            Loading listings…
          </p>
        )}
        {error && (
          <p className="mt-10 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        {!isLoading && !error && listings.length === 0 && (
          <div className="mt-10 border border-dashed border-stone-300 bg-white/50 px-6 py-12 text-center">
            <h2 className="font-serif text-2xl text-stone-800">No listings saved yet</h2>
            <p className="mt-2 text-sm text-stone-500">
              Start with a product photo and create your first draft.
            </p>
            <Link
              to="/"
              className="mt-6 inline-block bg-stone-900 px-5 py-3 text-xs uppercase tracking-[0.16em] text-white transition duration-200 hover:-translate-y-0.5 hover:bg-stone-700 active:translate-y-0"
            >
              Create a listing
            </Link>
          </div>
        )}
        {!isLoading && !error && listings.length > 0 && (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <Link
                key={listing.id}
                to={`/listings/${listing.id}`}
                style={{ animationDelay: `${Math.min(listings.indexOf(listing) * 45, 270)}ms` }}
                className="soft-enter group border border-stone-300 bg-white/70 transition duration-200 hover:-translate-y-1 hover:border-stone-500 hover:shadow-sm"
              >
                <img
                  src={listing.imageUrl}
                  alt={listing.title}
                  className="aspect-[4/3] w-full bg-stone-100 object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                />
                <div className="p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-stone-500">
                    {listing.brand || "Brand not identified"} · {listing.category}
                  </p>
                  <h2 className="mt-2 font-serif text-xl text-stone-900 group-hover:text-stone-600">
                    {listing.title}
                  </h2>
                  <p className="mt-3 text-xs text-stone-500">
                    {new Date(listing.createdAt).toLocaleDateString()} · {listing.status.toLowerCase()}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}
