import "server-only";
import { headers } from "next/headers";

/** The site's own address, e.g. https://chick-wars.vercel.app (or http://localhost:3000). */
export async function getOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
