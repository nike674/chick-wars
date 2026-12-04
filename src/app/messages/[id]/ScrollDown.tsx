"use client";

import { useEffect } from "react";

/** Keeps the newest message in view. */
export default function ScrollDown({ count }: { count: number }) {
  useEffect(() => {
    document.getElementById("chat-end")?.scrollIntoView({ block: "end" });
  }, [count]);
  return null;
}
