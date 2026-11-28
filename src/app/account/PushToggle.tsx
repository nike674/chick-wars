"use client";

import { useEffect, useState } from "react";
import { getPushPublicKey, removePushSubscription, savePushSubscription, sendTestPush } from "./push-actions";
import type { Dict, Locale } from "@/i18n/dictionaries";

type State = "loading" | "unsupported" | "iphone" | "blocked" | "off" | "on" | "notConfigured" | "badKey";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export default function PushToggle({ t, locale }: { t: Dict["account"]["push"]; locale: Locale }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return setState(isIos() && !isStandalone() ? "iphone" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true);
    setMessage(null);
    try {
      const res0 = await getPushPublicKey();
      if ("error" in res0) {
        if (res0.error === "badKey") {
          setDetail(res0.detail ?? null);
          return setState("badKey");
        }
        if (res0.error === "missingKey") return setState("notConfigured");
        return setMessage(t.failed);
      }
      const key = res0.key;

      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");

      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));

      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await savePushSubscription(json, locale);
      if (!res.ok) {
        if (res.error === "notConfigured") return setState("notConfigured");
        return setMessage(t.failed);
      }
      setState("on");
    } catch (e) {
      console.error(e);
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    const res = await sendTestPush().catch(() => ({ ok: false, text: "" }));
    setMessage(res.ok ? t.testSent : t.failed);
    setDetail(res.text || null);
    setBusy(false);
  }

  const btn = "rounded-full px-5 py-3 font-extrabold transition disabled:opacity-50";

  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface-2 p-5">
      <h2 className="text-xl font-black">🔔 {t.title}</h2>
      <p className="mt-1 text-muted">{t.intro}</p>

      <div className="mt-4">
        {state === "loading" && <p className="text-muted">…</p>}
        {state === "unsupported" && <p className="font-bold">{t.unsupported}</p>}
        {state === "blocked" && <p className="font-bold text-danger">{t.blocked}</p>}
        {state === "notConfigured" && <p className="font-bold text-orange-text">{t.notConfigured}</p>}
        {state === "badKey" && (
          <p className="font-bold text-orange-text">
            {t.badKey}
            {detail && <span className="mt-1 block break-words font-mono text-xs font-normal text-muted">{detail}</span>}
          </p>
        )}

        {state === "off" && (
          <button type="button" onClick={turnOn} disabled={busy} className={`${btn} bg-green text-on-green hover:bg-green-hover`}>
            {busy ? t.working : t.turnOn}
          </button>
        )}

        {state === "on" && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-extrabold text-green-text">{t.on}</span>
            <button type="button" onClick={test} disabled={busy} className={`${btn} bg-green text-on-green hover:bg-green-hover`}>
              {t.test}
            </button>
            <button type="button" onClick={turnOff} disabled={busy} className={`${btn} border border-line bg-surface text-text hover:bg-bg`}>
              {t.turnOff}
            </button>
          </div>
        )}

        {message && (
          <p role="status" className="mt-3 font-bold">
            {message}
          </p>
        )}
        {detail && state === "on" && (
          <p className="mt-1 break-words font-mono text-xs text-muted">{detail}</p>
        )}
      </div>

      {(state === "iphone" || (state !== "on" && typeof navigator !== "undefined" && isIos())) && (
        <p className="mt-4 rounded-xl bg-yellow-soft px-4 py-3 text-sm font-bold">{t.iphone}</p>
      )}
      <p className="mt-4 text-sm text-muted">{t.otherDevices}</p>
    </section>
  );
}
