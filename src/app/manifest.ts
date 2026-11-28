import type { MetadataRoute } from "next";

// Lets people "Add to Home Screen" (needed for notifications on iPhone).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chick Wars",
    short_name: "Chick Wars",
    description: "Order Chick Wars card packs.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffbf0",
    theme_color: "#3f8a3a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
