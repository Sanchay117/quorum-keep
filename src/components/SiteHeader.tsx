"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Fleets", mobileLabel: "Fleets" },
  { href: "/try", label: "Fuji Sandbox", mobileLabel: "Sandbox" },
  { href: "/proof", label: "Mainnet Census", mobileLabel: "Census" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--ground)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5 text-[var(--ink)]">
          <span
            aria-hidden
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--ink)]/15 bg-[var(--dark-panel)] text-white transition-transform duration-300 group-hover:scale-105"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              className="transition-transform duration-500 ease-out group-hover:rotate-45"
            >
              <circle cx="8" cy="8" r="5.5" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.4" />
              <path d="M8 2.5 A5.5 5.5 0 1 1 3.1 10.6" stroke="#ff6252" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="8" cy="8" r="1.7" fill="#ffffff" />
            </svg>
          </span>
          <span className="whitespace-nowrap text-[15px] font-medium tracking-[-0.02em]">Quorum Keep</span>
          <span className="hidden rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] sm:inline-block">
            ACP-77
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/l1/")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`btn-tactile whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] sm:px-3 sm:text-[13px] ${
                  active
                    ? "bg-[var(--dark-panel)] text-white shadow-xs"
                    : "text-[var(--ink-muted)] hover:bg-[var(--ground-alt)] hover:text-[var(--ink)]"
                }`}
              >
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
