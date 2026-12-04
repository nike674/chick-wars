"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addPackImage, deletePackImage, makeMainImage } from "./actions";
import SubmitButton from "../SubmitButton";
import { createClient } from "@/lib/supabase/client";

type Img = { id: string; url: string };

/** Shrinks a photo to max 1600px and turns it into a JPEG (phone photos are huge). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the picture"))), "image/jpeg", 0.85),
  );
}

export default function ImageManager({
  packId,
  images,
  labels,
}: {
  packId: string;
  images: Img[];
  labels: Record<string, string>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const supabase = createClient();
    const list = Array.from(files).slice(0, 10);
    try {
      for (let i = 0; i < list.length; i++) {
        setBusy(`${labels.uploading} ${i + 1}/${list.length}`);
        let blob: Blob;
        try {
          blob = await shrink(list[i]);
        } catch {
          throw new Error(`${list[i].name}: ${labels.badImage}`);
        }
        const path = `${packId}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("pack-images")
          .upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (upErr) throw new Error(upErr.message);
        const res = await addPackImage(packId, path);
        if (res.error) {
          await supabase.storage.from("pack-images").remove([path]);
          throw new Error(res.error);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    }
  }

  return (
    <section className="mt-10" aria-labelledby="images-title">
      <h2 id="images-title" className="text-2xl font-black">
        🖼️ {labels.images}
      </h2>
      <p className="mt-1 text-muted">{labels.imagesHint}</p>

      {error && (
        <p role="alert" className="mt-3 break-words rounded-2xl border border-danger/40 bg-danger/10 px-5 py-3 font-bold text-danger">
          ⚠️ {labels.uploadFailed} {error}
        </p>
      )}

      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="relative aspect-[3/4]">
              <Image src={img.url} alt="" fill sizes="(min-width: 640px) 25vw, 50vw" className="object-cover" />
              {i === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-green px-2.5 py-0.5 text-xs font-extrabold text-on-green">
                  ★ {labels.main}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5 p-2">
              {i > 0 && (
                <form action={makeMainImage}>
                  <input type="hidden" name="pack_id" value={packId} />
                  <input type="hidden" name="image_id" value={img.id} />
                  <SubmitButton label={`★ ${labels.makeMain}`} pendingLabel="…" variant="secondary" small />
                </form>
              )}
              <form action={deletePackImage}>
                <input type="hidden" name="pack_id" value={packId} />
                <input type="hidden" name="image_id" value={img.id} />
                <SubmitButton
                  label={labels.removeImage}
                  pendingLabel="…"
                  confirmText={labels.removeImageConfirm}
                  variant="danger"
                  small
                />
              </form>
            </div>
          </li>
        ))}
        <li>
          <label
            className={`flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-3 text-center font-extrabold transition hover:bg-surface-2 ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <span className="text-4xl" aria-hidden>
              {busy ? "⏳" : "＋"}
            </span>
            {busy ?? labels.addImages}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={Boolean(busy)}
              onChange={(e) => upload(e.target.files)}
            />
          </label>
        </li>
      </ul>
    </section>
  );
}
