import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import LangSwitch from "./LangSwitch";
import MobileMenu from "./MobileMenu";
import NavLinks from "./NavLinks";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";

export default async function Header() {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  const items = [
    { href: "/", label: t.nav.home },
    { href: "/shop", label: t.nav.shop },
    { href: "/orders", label: t.nav.orders },
    ...(user?.isAdmin ? [{ href: "/admin", label: t.nav.admin }] : []),
  ];
  const accountLink = user
    ? { href: "/account", label: t.nav.account }
    : { href: "/login", label: t.nav.login };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="shrink-0" aria-label="Chick Wars">
          <Logo className="h-11 w-auto" />
        </Link>

        <nav className="ml-4 flex-1">
          <NavLinks items={items} />
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LangSwitch locale={locale} label={t.lang.label} />
          <ThemeToggle labels={t.theme} />
          <Link
            href="/cart"
            aria-label={t.nav.cart}
            title={t.nav.cart}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-text hover:bg-surface-2"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" />
              <circle cx="10" cy="20" r="1.3" />
              <circle cx="17" cy="20" r="1.3" />
            </svg>
          </Link>
          <Link
            href={accountLink.href}
            className={`hidden rounded-full px-4 py-2 font-bold transition sm:inline-block ${
              user
                ? "border border-line bg-surface text-text hover:bg-surface-2"
                : "bg-green text-on-green hover:bg-green-hover"
            }`}
          >
            {accountLink.label}
          </Link>
          <MobileMenu items={[...items, accountLink]} label={t.nav.menu} />
        </div>
      </div>
    </header>
  );
}
