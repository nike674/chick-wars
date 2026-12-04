"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Checks for new messages every few seconds while the page is open and visible. */
export default function ChatRefresh({ seconds = 4 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
