"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Locale } from "@/i18n/dictionaries";

/** EN / BG switch. Saves the choice in a cookie (1 year) and reloads the page text. */
export default function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(next: Locale) {
    if (next === locale) return;
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex h-10 items-center rounded-full border border-line bg-surface p-1 text-sm font-bold ${pending ? "opacity-60" : ""}`}
    >
      {(["bg", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={l === locale}
          className={`h-8 rounded-full px-3 uppercase transition ${
            l === locale ? "bg-yellow text-[#2a2418]" : "text-muted hover:text-text"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
