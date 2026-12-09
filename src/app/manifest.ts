import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Navo: Rute KRL, MRT, LRT & TransJakarta",
    short_name: "Navo",
    description: "Cari rute, jadwal, dan peta KRL, MRT, LRT, dan TransJakarta Jabodetabek.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#3A8DEB",
    theme_color: "#3A8DEB",
    lang: "id",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
