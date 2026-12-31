import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import DaftarSW from "@/components/DaftarSW";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--nf-jakarta", display: "swap" });

const URL_SITUS = process.env.NEXT_PUBLIC_SITE_URL || "https://navo.fauzyy.my.id";

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITUS),
  title: { default: "Navo — Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek", template: "%s · Navo" },
  description: "Cari rute tercepat & termurah di 239 jalur resmi Jabodetabek: KRL, MRT, LRT, TransJakarta, Mikrotrans, Transjabodetabek & Bus Kota Bodetabek. Lengkap dengan jadwal GAPEKA, tarif Pergub DKI 31/2026, panduan transit & cuaca BMKG.",
  keywords: ["rute KRL", "rute MRT Jakarta", "LRT Jabodebek", "LRT Jakarta", "TransJakarta", "Transjabodetabek", "Mikrotrans", "JakLingko", "Bus Tayo", "BisKita Depok", "peta transportasi Jabodetabek", "Navo"],
  applicationName: "Navo",
  appleWebApp: { capable: true, title: "Navo", statusBarStyle: "default" },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: URL_SITUS,
    siteName: "Navo",
    title: "Navo — Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek",
    description: "Perencana rute multi-moda Jabodetabek (239 jalur resmi): KRL, MRT, LRT, TransJakarta, Mikrotrans, Bus Kota Bodetabek, tarif Pergub DKI 31/2026 & info cuaca BMKG.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Navo — Rute KRL, MRT, LRT & TransJakarta Jabodetabek",
    description: "Cari rute tercepat & termurah di 239 jalur resmi Jabodetabek, jadwal KRL, panduan peron transit & info cuaca BMKG.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#F5F8FC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SKRIP_TEMA = `(function(){try{var t=localStorage.getItem("navo-tema");if(t!=="gelap"&&t!=="terang"){t=matchMedia("(prefers-color-scheme:dark)").matches?"gelap":"terang";}document.documentElement.dataset.tema=t;document.documentElement.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="gelap"?"#0F172A":"#F5F8FC";}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA }} />
      </head>
      <body>
        {children}
        <DaftarSW />
      </body>
    </html>
  );
}
