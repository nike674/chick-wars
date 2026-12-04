import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import LangSwitch from "./LangSwitch";
import MobileMenu from "./MobileMenu";
import NavLinks from "./NavLinks";
import CartButton from "./cart/CartButton";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getUnreadChats } from "@/lib/chat";

export default async function Header() {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  const unread = user ? await getUnreadChats() : 0;
  const items = [
    { href: "/", label: t.nav.home },
    { href: "/shop", label: t.nav.shop },
    { href: "/orders", label: t.nav.orders },
    ...(user ? [{ href: "/trade", label: unread > 0 ? `${t.nav.trade} (${unread})` : t.nav.trade }] : []),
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
          <CartButton label={t.nav.cart} />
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
