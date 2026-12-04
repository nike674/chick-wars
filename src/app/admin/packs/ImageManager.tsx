"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addPackImage, deletePackImage, makeMainImage } from "./actions";
import CameraModal from "./CameraModal";
import Cropper from "./Cropper";
import SubmitButton from "../SubmitButton";
import { createClient } from "@/lib/supabase/client";

type Img = { id: string; url: string };

/** Any picture file → canvas (max 2400px so phones don't run out of memory). */
async function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c;
}

/** Shrinks to max 1600px and makes a JPEG for uploading. */
function toJpeg(source: HTMLCanvasElement): Promise<Blob> {
  const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
  const c = document.createElement("canvas");
  c.width = Math.round(source.width * scale);
  c.height = Math.round(source.height * scale);
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the picture"))), "image/jpeg", 0.88),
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
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraFileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);
  const [queue, setQueue] = useState<File[]>([]); // chosen files still to crop
  const [current, setCurrent] = useState<{ photo: HTMLCanvasElement; position?: string } | null>(null);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(canvas: HTMLCanvasElement) {
    setBusy(labels.uploading);
    setError(null);
    const supabase = createClient();
    try {
      const blob = await toJpeg(canvas);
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
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  /** Open the next chosen file in the cropper (or finish). */
  async function next(files: File[], all = total) {
    setCurrent(null);
    setQueue(files);
    if (!files.length) return;
    const [file, ...rest] = files;
    try {
      const photo = await fileToCanvas(file);
      setQueue(rest);
      setCurrent({ photo, position: all > 1 ? `${all - rest.length}/${all}` : undefined });
    } catch {
      setError(`${file.name}: ${labels.badImage}`);
      next(rest, all);
    }
  }

  function chooseFiles(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, 10);
    if (fileRef.current) fileRef.current.value = "";
    if (cameraFileRef.current) cameraFileRef.current.value = "";
    setTotal(files.length);
    setError(null);
    next(files, files.length);
  }

  const cameraFailed = useCallback(() => {
    // No live camera (old phone, or permission refused) → use the phone's camera app.
    setCamera(false);
    cameraFileRef.current?.click();
  }, []);

  return (
    <section className="mt-6" aria-labelledby="images-title">
      <h2 id="images-title" className="text-2xl font-black">
        🖼️ {labels.images}
      </h2>
      <p className="mt-1 text-muted">{labels.imagesHint}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => {
            setError(null);
            if (typeof navigator.mediaDevices?.getUserMedia === "function") setCamera(true);
            else cameraFileRef.current?.click();
          }}
          className="flex-1 rounded-full bg-green px-5 py-3 font-extrabold text-on-green hover:bg-green-hover disabled:opacity-60 sm:flex-none"
        >
          📷 {labels.scan}
        </button>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => fileRef.current?.click()}
          className="flex-1 rounded-full border border-line bg-surface px-5 py-3 font-extrabold hover:bg-surface-2 disabled:opacity-60 sm:flex-none"
        >
          🖼️ {labels.addImages}
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => chooseFiles(e.target.files)} />
        <input
          ref={cameraFileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => chooseFiles(e.target.files)}
        />
      </div>

      {busy && <p className="mt-3 font-bold">⏳ {busy}</p>}
      {error && (
        <p role="alert" className="mt-3 break-words rounded-2xl border border-danger/40 bg-danger/10 px-5 py-3 font-bold text-danger">
          ⚠️ {labels.uploadFailed} {error}
        </p>
      )}

      {images.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line p-5 text-center text-muted">{labels.noImages}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="relative aspect-[3/4] bg-surface-2">
                <Image src={img.url} alt="" fill sizes="(min-width: 640px) 25vw, 50vw" className="object-contain" />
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
                  <SubmitButton label={labels.removeImage} pendingLabel="…" confirmText={labels.removeImageConfirm} variant="danger" small />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {camera && (
        <CameraModal
          labels={labels}
          onClose={() => setCamera(false)}
          onFail={cameraFailed}
          onPhoto={(photo) => {
            setCamera(false);
            setTotal(1);
            setCurrent({ photo });
          }}
        />
      )}

      {current && (
        <Cropper
          key={current.position ?? "one"}
          photo={current.photo}
          position={current.position}
          labels={labels}
          onSkip={() => next(queue)}
          onSave={async (cropped) => {
            const rest = queue;
            setCurrent(null);
            await upload(cropped);
            next(rest);
          }}
        />
      )}
    </section>
  );
}
