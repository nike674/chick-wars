"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the order every few seconds while we wait for Stripe to confirm the payment. */
export default function AutoRefresh({ seconds = 3, maxTimes = 20 }: { seconds?: number; maxTimes?: number }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      if (++n > maxTimes) return clearInterval(id);
      router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds, maxTimes]);
  return null;
}
