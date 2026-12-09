import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Navo: Rute KRL, MRT & LRT",
    short_name: "Navo",
    description: "Cari rute, jadwal, dan peta KRL, MRT, LRT Jabodetabek.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F8FC",
    theme_color: "#3A8DEB",
    lang: "id",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
