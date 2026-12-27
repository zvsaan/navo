import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://navo.fauzyy.my.id";
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/rute`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/peta`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/jadwal`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/jalur`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/cuaca`, lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: `${base}/sumber/tarif`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/sumber/legal`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];
}
