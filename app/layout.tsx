import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SupabaseProvider } from "@/components/supabase-provider";
import { LanguageProvider } from "@/lib/context/LanguageContext";
import { Toaster } from "sonner";
import SalgesDialogHost from "@/components/ui/salges-dialog-host";
import { APP_VERSION } from "@/lib/app-version";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SALGES ERP Bureau — Système de Gestion & Distribution",
  description: "SALGES ERP Desktop — Système de Gestion Commerciale, Comptabilité, Logistique & Distribution",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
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
