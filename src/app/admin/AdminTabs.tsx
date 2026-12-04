"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The tabs at the top of every admin page. Scrolls sideways on small phones. */
export default function AdminTabs({ items }: { items: { href: string; label: string; count?: number }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-4 mt-5 overflow-x-auto px-4">
      <ul className="flex w-max gap-2 pb-1">
        {items.map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-extrabold transition ${
                  active ? "bg-green text-on-green" : "border border-line bg-surface hover:bg-surface-2"
                }`}
              >
                {item.label}
                {item.count ? (
                  <span className="rounded-full bg-orange px-2 text-sm text-white dark:text-[#1f0f05]">{item.count}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
