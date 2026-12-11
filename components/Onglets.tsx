"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ONGLETS = [
  { href: "/", label: "Besoin de stock" },
  { href: "/consommables", label: "Formulaire Consommables" },
];

export default function Onglets() {
  const path = usePathname();
  return (
    <nav className="onglets no-print" aria-label="Sections du site">
      {ONGLETS.map((o) => {
        const actif = o.href === "/" ? path === "/" : path.startsWith(o.href);
        return (
          <Link key={o.href} href={o.href} className={actif ? "actif" : ""} aria-current={actif ? "page" : undefined}>
            {o.label}
          </Link>
        );
      })}
    </nav>
  );
}
