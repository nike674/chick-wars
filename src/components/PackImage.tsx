import Image from "next/image";
import PackArt from "./PackArt";
import type { Pack } from "@/lib/types";
import type { Locale } from "@/i18n/dictionaries";

/** First uploaded photo of a pack, or the placeholder art if there is none. */
export default function PackImage({
  pack,
  locale,
  sizes,
  priority,
}: {
  pack: Pack;
  locale: Locale;
  sizes: string;
  priority?: boolean;
}) {
  const src = pack.images[0];
  if (!src) return <PackArt name={pack.name[locale]} color={pack.color} className="w-full" />;
  return (
    <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-surface-2">
      <Image src={src} alt={pack.name[locale]} fill sizes={sizes} priority={priority} className="object-contain" />
    </div>
  );
}
