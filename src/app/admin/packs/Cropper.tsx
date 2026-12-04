"use client";

import { useEffect, useRef, useState } from "react";
import { detectPack, type Box } from "./detect";

type Drag = { mode: "move" | "nw" | "ne" | "sw" | "se"; startX: number; startY: number; box: Box };

const FULL: Box = { x: 0, y: 0, w: 1, h: 1 };
const MIN = 0.08;

/**
 * Shows the photo with the pack found automatically. The person can drag the
 * box or its corners to fix it, rotate the photo, then save just that part.
 */
export default function Cropper({
  photo,
  labels,
  position,
  onSave,
  onSkip,
}: {
  photo: HTMLCanvasElement;
  labels: Record<string, string>;
  position?: string;
  onSave: (cropped: HTMLCanvasElement) => void;
  onSkip: () => void;
}) {
  const [image, setImage] = useState(photo);
  const [box, setBox] = useState<Box>(FULL);
  const [found, setFound] = useState<boolean | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const [url, setUrl] = useState("");

  // New/rotated photo → show it and look for the pack.
  useEffect(() => {
    setUrl(image.toDataURL("image/jpeg", 0.8));
    const b = detectPack(image, image.width, image.height);
    setFound(Boolean(b));
    setBox(b ?? { x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  }, [image]);

  function rotate() {
    const c = document.createElement("canvas");
    c.width = image.height;
    c.height = image.width;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, 0, 0);
    setImage(c);
  }

  function findAgain() {
    const b = detectPack(image, image.width, image.height);
    setFound(Boolean(b));
    if (b) setBox(b);
  }

  function save() {
    const sx = Math.round(box.x * image.width), sy = Math.round(box.y * image.height);
    const sw = Math.max(1, Math.round(box.w * image.width)), sh = Math.max(1, Math.round(box.h * image.height));
    const c = document.createElement("canvas");
    c.width = sw;
    c.height = sh;
    c.getContext("2d")!.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
    onSave(c);
  }

  function down(mode: Drag["mode"]) {
    return (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.target as Element).setPointerCapture(e.pointerId);
      dragRef.current = { mode, startX: e.clientX, startY: e.clientY, box };
    };
  }

  function move(e: React.PointerEvent) {
    const d = dragRef.current, area = areaRef.current;
    if (!d || !area) return;
    const rect = area.getBoundingClientRect();
    const dx = (e.clientX - d.startX) / rect.width, dy = (e.clientY - d.startY) / rect.height;
    let { x, y, w, h } = d.box;
    if (d.mode === "move") {
      x = Math.min(Math.max(0, x + dx), 1 - w);
      y = Math.min(Math.max(0, y + dy), 1 - h);
    } else {
      let x1 = x + w, y1 = y + h;
      if (d.mode.includes("w")) x = Math.min(Math.max(0, x + dx), x1 - MIN);
      if (d.mode.includes("e")) x1 = Math.max(Math.min(1, x1 + dx), x + MIN);
      if (d.mode.includes("n")) y = Math.min(Math.max(0, y + dy), y1 - MIN);
      if (d.mode.includes("s")) y1 = Math.max(Math.min(1, y1 + dy), y + MIN);
      w = x1 - x;
      h = y1 - y;
    }
    setBox({ x, y, w, h });
  }

  const corner = "absolute h-7 w-7 rounded-full border-4 border-white bg-green shadow-lg touch-none";

  return (
    <div role="dialog" aria-modal="true" aria-label={labels.cropTitle} className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <p className="relative z-10 bg-black p-3 text-center font-bold">
        {found === null ? "…" : found ? `✓ ${labels.found}` : `⚠️ ${labels.notFound}`}
        {position && <span className="ml-2 text-white/70">({position})</span>}
      </p>

      <div className="grid min-h-0 flex-1 place-items-center p-4" onPointerMove={move} onPointerUp={() => (dragRef.current = null)}>
        {url && (
          <div ref={areaRef} className="relative inline-block select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" draggable={false} className="block max-h-[calc(100dvh-230px)] max-w-full" />
            <div
              onPointerDown={down("move")}
              className="absolute cursor-move touch-none border-2 border-white"
              style={{
                left: `${box.x * 100}%`,
                top: `${box.y * 100}%`,
                width: `${box.w * 100}%`,
                height: `${box.h * 100}%`,
                boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)",
              }}
            >
              <span onPointerDown={down("nw")} className={`${corner} -left-3.5 -top-3.5 cursor-nwse-resize`} />
              <span onPointerDown={down("ne")} className={`${corner} -right-3.5 -top-3.5 cursor-nesw-resize`} />
              <span onPointerDown={down("sw")} className={`${corner} -bottom-3.5 -left-3.5 cursor-nesw-resize`} />
              <span onPointerDown={down("se")} className={`${corner} -bottom-3.5 -right-3.5 cursor-nwse-resize`} />
            </div>
          </div>
        )}
      </div>

      <p className="relative z-10 px-4 text-center text-sm text-white/80">{labels.cropHint}</p>
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 bg-black p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={onSkip} className="rounded-full border border-white/40 px-4 py-2.5 font-bold">
          {labels.cancel}
        </button>
        <button type="button" onClick={rotate} className="rounded-full border border-white/40 px-4 py-2.5 font-bold">
          ↻ {labels.rotate}
        </button>
        <button type="button" onClick={findAgain} className="rounded-full border border-white/40 px-4 py-2.5 font-bold">
          🔍 {labels.findAgain}
        </button>
        <button type="button" onClick={() => setBox(FULL)} className="rounded-full border border-white/40 px-4 py-2.5 font-bold">
          {labels.wholePhoto}
        </button>
        <button type="button" onClick={save} className="rounded-full bg-green px-6 py-2.5 text-lg font-black text-on-green">
          ✓ {labels.usePhoto}
        </button>
      </div>
    </div>
  );
}
