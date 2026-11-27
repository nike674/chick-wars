import Link from "next/link";
import { getT } from "@/i18n/server";

/** Temporary page used for sections built in later phases. */
export default async function ComingSoon({ title }: { title: string }) {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-black">{title}</h1>
      <p className="mt-3 text-muted">{t.common.comingSoon}</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-green px-6 py-3 font-bold text-on-green">
        {t.common.backHome}
      </Link>
    </div>
  );
}
