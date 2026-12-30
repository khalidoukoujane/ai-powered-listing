import { Link, NavLink } from "react-router-dom";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b border-stone-300 pb-5">
      <Link className="text-xs font-semibold tracking-[0.25em]" to="/">
        AI <span className="font-normal text-stone-500">LENS</span>
      </Link>
      <nav aria-label="Main navigation" className="flex items-center gap-3 sm:gap-5">
        <NavLink
          end
          className={({ isActive }) =>
            `border-b pb-1 text-[10px] uppercase tracking-[0.12em] transition-colors duration-200 sm:text-xs ${
              isActive
                ? "border-stone-900 text-stone-950"
                : "border-transparent text-stone-600 hover:text-stone-950"
            }`
          }
          to="/"
        >
          Create listing
        </NavLink>
        <NavLink
          className={({ isActive }) =>
            `border-b pb-1 text-[10px] uppercase tracking-[0.12em] transition-colors duration-200 sm:text-xs ${
              isActive
                ? "border-stone-900 text-stone-950"
                : "border-transparent text-stone-600 hover:text-stone-950"
            }`
          }
          to="/listings"
        >
          Saved listings
        </NavLink>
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
