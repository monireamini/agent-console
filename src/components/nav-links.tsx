"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/chats/demo", label: "Chat demo" },
];

// Home matches only "/". Any other link matches its own page and the pages below it.
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// A client component, because usePathname() reads the current URL in the browser.
// It is a small island: the layout around it stays a Server Component.
export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="mx-auto flex max-w-5xl gap-4 px-4 pt-6 text-sm">
      {NAV_LINKS.map((link) => {
        const active = isActive(pathname, link.href);

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={active ? "text-ink" : "text-muted hover:text-ink"}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
