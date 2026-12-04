import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CartProvider } from "@/components/cart/CartProvider";
import { getLocale } from "@/i18n/server";

// Rounded, friendly font that supports both Latin and Cyrillic (Bulgarian).
const nunito = Nunito({
  subsets: ["latin", "cyrillic"],
  variable: "--font-nunito",
  display: "swap",
});

const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://chick-wars.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Chick Wars", template: "%s · Chick Wars" },
  description: "Order Chick Wars card packs. A new limited collection every month.",
  // The preview picture shown when the link is shared (Viber, WhatsApp, Messenger…).
  // The picture itself is src/app/opengraph-image.png.
  openGraph: {
    type: "website",
    siteName: "Chick Wars",
    title: "Chick Wars",
    description: "Order Chick Wars card packs. A new limited collection every month.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffbf0" },
    { media: "(prefers-color-scheme: dark)", color: "#16140e" },
  ],
};

// Runs before the page is painted so there is no flash of the wrong theme.
// Uses the saved choice, otherwise the phone/computer's own setting.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={nunito.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <CartProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
