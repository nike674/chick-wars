import Link from "next/link";
import type { Dict } from "@/i18n/dictionaries";

/** Title, Board/Messages tabs and the safety reminder shown on every chat page. */
export function ChatHeader({ t, active, unread }: { t: Dict; active: "board" | "messages"; unread: number }) {
  const tab = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-4 py-2 font-extrabold transition ${
      on ? "bg-green text-on-green" : "border border-line bg-surface hover:bg-surface-2"
    }`;
  return (
    <>
      <h1 className="text-3xl font-black sm:text-4xl">{t.chat.title}</h1>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label={t.chat.title}>
        <Link href="/trade" className={tab(active === "board")} aria-current={active === "board" ? "page" : undefined}>
          🔁 {t.chat.board}
        </Link>
        <Link href="/messages" className={tab(active === "messages")} aria-current={active === "messages" ? "page" : undefined}>
          💬 {t.chat.messages}
          {unread > 0 && <span className="rounded-full bg-orange px-2 text-sm text-white dark:text-[#1f0f05]">{unread}</span>}
        </Link>
      </nav>
      <SafetyNote t={t} />
    </>
  );
}

export function SafetyNote({ t }: { t: Dict }) {
  return (
    <p className="mt-4 rounded-2xl border border-yellow bg-yellow-soft px-4 py-3 text-sm font-bold text-text dark:bg-surface-2">
      🛡️ {t.chat.safety}
    </p>
  );
}

/** Shown when someone isn't allowed to chat yet. */
export function ChatLocked({ t, ready }: { t: Dict; ready: boolean }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center">
      <p className="text-5xl" aria-hidden>
        🔒
      </p>
      <h1 className="mt-4 text-3xl font-black">{t.chat.title}</h1>
      <p className="mt-3 text-lg">{ready ? t.chat.locked : t.chat.errors.notSetUp}</p>
      <Link href="/shop" className="mt-6 inline-block rounded-full bg-green px-6 py-3 font-extrabold text-on-green hover:bg-green-hover">
        {t.nav.shop}
      </Link>
    </div>
  );
}

export function ChatFlash({ t, ok, error }: { t: Dict; ok?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="mt-4 rounded-2xl border border-danger/40 bg-danger/10 px-5 py-3 font-bold text-danger">
        ⚠️ {t.chat.errors[error as keyof typeof t.chat.errors] ?? t.chat.errors.generic}
      </p>
    );
  const msg = ok ? t.chat.okMsg[ok as keyof typeof t.chat.okMsg] : undefined;
  if (msg)
    return (
      <p role="status" className="mt-4 rounded-2xl border border-green/40 bg-green/10 px-5 py-3 font-bold text-green-text">
        ✓ {msg}
      </p>
    );
  return null;
}

export function NameTag({ name, admin, t }: { name: string; admin: boolean; t: Dict }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-extrabold">
      {name}
      {admin && <span className="rounded-full bg-green px-2 py-0.5 text-[10px] uppercase text-on-green">{t.account.roles.admin}</span>}
    </span>
  );
}
