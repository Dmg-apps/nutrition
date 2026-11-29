import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "NutriLife", template: "%s · NutriLife" },
  description: "Gestión de consulta de nutrición asistida por inteligencia artificial",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-right" closeButton toastOptions={{ className: "!rounded-lg !border-sand-200 !text-[13px] !shadow-[var(--shadow-pop)]" }} />
      </body>
    </html>
  );
}
