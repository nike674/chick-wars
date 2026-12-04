"use client";

import Image from "next/image";
import { useState } from "react";
import PackArt from "./PackArt";

type Labels = { picture: string; of: string; previous: string; next: string };

/** Big picture + thumbnails. Swipe-free and simple: tap a thumbnail or the arrows. */
export default function Gallery({
  images,
  name,
  color,
  labels,
}: {
  images: string[];
  name: string;
  color: string;
  labels: Labels;
}) {
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="mx-auto w-full max-w-sm rounded-3xl bg-yellow-soft p-6">
        <PackArt name={name} color={color} className="w-full" />
      </div>
    );
  }

  const go = (i: number) => setIndex((i + images.length) % images.length);

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-surface-2 ring-1 ring-line">
        <Image
          src={images[index]}
          alt={`${name} – ${labels.picture} ${index + 1} ${labels.of} ${images.length}`}
          fill
          sizes="(max-width: 768px) 100vw, 448px"
          priority
          className="object-contain"
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label={labels.previous}
              className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-2xl font-black text-text shadow"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label={labels.next}
              className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-2xl font-black text-text shadow"
            >
              ›
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`${labels.picture} ${i + 1}`}
                aria-current={i === index}
                className={`relative block h-20 w-16 overflow-hidden rounded-xl ring-2 transition ${
                  i === index ? "ring-orange" : "ring-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <Image src={src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
