"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "New" },
  { href: "/notes", label: "Notes" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          Content Notes
        </Link>
        <nav>
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={
                (l.href === "/" ? pathname === "/" : pathname.startsWith(l.href))
                  ? "nav-link active"
                  : "nav-link"
              }
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
