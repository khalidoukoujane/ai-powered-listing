import { Link } from "react-router-dom";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b border-stone-300 pb-5">
      <Link className="text-xs font-semibold tracking-[0.25em]" to="/">
        AI <span className="font-normal text-stone-500">LENS</span>
      </Link>
      <nav aria-label="Main navigation" className="flex items-center gap-5 text-xs">
        <Link className="uppercase tracking-[0.14em] text-stone-600 hover:text-stone-950" to="/">
          Create listing
        </Link>
        <Link
          className="uppercase tracking-[0.14em] text-stone-600 hover:text-stone-950"
          to="/listings"
        >
          Saved listings
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-300 pt-4 text-xs text-stone-500">
      AI Lens · Seller tools
    </footer>
  );
}
