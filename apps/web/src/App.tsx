import { useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";

type HealthResponse = {
  status: string;
  service: string;
};

function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((response) => {
        if (!response.ok) throw new Error("API health check failed");
        return response.json() as Promise<HealthResponse>;
      })
      .then(setHealth)
      .catch(() => setError("Could not connect to the API."));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-10">
      <header className="flex items-center justify-between border-b border-stone-300 pb-5">
        <Link className="text-xs font-semibold tracking-[0.25em]" to="/">
          AI <span className="font-normal text-stone-500">LENS</span>
        </Link>
        <span className="text-xs uppercase tracking-[0.18em] text-stone-500">
          Seller studio
        </span>
      </header>
      <section className="flex flex-1 flex-col justify-center py-20">
        <p className="mb-5 text-xs uppercase tracking-[0.25em] text-stone-500">
          A considered way to list
        </p>
        <h1 className="max-w-2xl font-serif text-5xl leading-tight text-stone-900 sm:text-7xl">
          Your pieces,
          <br />
          presented beautifully.
        </h1>
        <p className="mt-6 max-w-lg text-base leading-7 text-stone-600">
          Create thoughtful listings for pre-loved luxury, starting with a
          photograph.
        </p>
        <div className="mt-10">
          <span
            className={`inline-flex items-center gap-2 text-sm ${
              health ? "text-emerald-800" : error ? "text-red-800" : "text-stone-500"
            }`}
            role="status"
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            {health ? "API connected" : error ?? "Connecting to API…"}
          </span>
        </div>
      </section>
      <footer className="border-t border-stone-300 pt-4 text-xs text-stone-500">
        AI Lens · Seller tools
      </footer>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  );
}
