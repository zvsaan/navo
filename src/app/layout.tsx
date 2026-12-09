import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import DaftarSW from "@/components/DaftarSW";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--nf-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Navo: Rute KRL, MRT, LRT & TransJakarta", template: "%s · Navo" },
  description: "Cari rute, jadwal, dan peta KRL, MRT, LRT, dan TransJakarta Jabodetabek.",
  applicationName: "Navo",
  appleWebApp: { capable: true, title: "Navo", statusBarStyle: "default" },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F5F8FC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body>
        {children}
        <DaftarSW />
      </body>
    </html>
  );
}
