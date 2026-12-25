import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { SupabaseProvider } from "@/components/supabase-provider";
import { LanguageProvider } from "@/lib/context/LanguageContext";
import { Toaster } from "sonner";
import SalgesDialogHost from "@/components/ui/salges-dialog-host";
import { APP_VERSION } from "@/lib/app-version";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0f172a",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SALGES DESKTOP — Système de Gestion & Distribution",
  description: "SALGES DESKTOP — Système de Gestion Commerciale, Comptabilité, Logistique & Distribution",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: `/icon.svg?v=${APP_VERSION}`, type: "image/svg+xml" },
      { url: `/icon-192.png?v=${APP_VERSION}`, sizes: "192x192", type: "image/png" },
      { url: `/icon-512.png?v=${APP_VERSION}`, sizes: "512x512", type: "image/png" },
    ],
    shortcut: `/favicon.ico?v=${APP_VERSION}`,
    apple: `/apple-touch-icon.png?v=${APP_VERSION}`,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      dir="ltr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased overflow-x-clip`}
    >
      <body suppressHydrationWarning className="min-h-full w-full max-w-full overflow-x-clip flex flex-col">
        <Script id="salges-sw-cleanup" strategy="afterInteractive">
          {`(function(){try{if(typeof window==='undefined')return;var hadCtrl=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);var p1=(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)?navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));}):Promise.resolve([]);var p2=window.caches?caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}):Promise.resolve([]);Promise.all([p1,p2]).then(function(res){var unregCount=(res[0]&&res[0].length)||0;var cacheCount=(res[1]&&res[1].length)||0;if((hadCtrl||unregCount>0||cacheCount>0)&&!sessionStorage.getItem('__salges_desktop_sw_cleared_v2')){sessionStorage.setItem('__salges_desktop_sw_cleared_v2','1');window.location.reload();}});}catch(e){}})();`}
        </Script>
        <SupabaseProvider>
          <LanguageProvider>
            {children}
            <SalgesDialogHost />
          </LanguageProvider>
        </SupabaseProvider>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
