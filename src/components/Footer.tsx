import Logo from "./Logo";
import { getT } from "@/i18n/server";

export default async function Footer() {
  const { t } = await getT();
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between">
        <Logo className="h-12 w-auto" />
        <p>
          © {new Date().getFullYear()} Chick Wars. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
