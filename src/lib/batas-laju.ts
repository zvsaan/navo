// Pembatas laju permintaan (sliding-window per IP di memori) untuk melindungi endpoint AI & geocoder dari spam/bot.

export type HasilBatas = { boleh: boolean; sisa: number; cobaLagiDetik: number };

export function buatPembatas(maks: number, jendelaMs: number, maksKunci = 2000) {
  const catatan = new Map<string, number[]>();

  return function cek(kunci: string, kini: number = Date.now()): HasilBatas {
    const batas = kini - jendelaMs;
    const lama = (catatan.get(kunci) ?? []).filter((t) => t > batas);
    if (lama.length >= maks) {
      const palingAwal = lama[0] ?? kini;
      catatan.set(kunci, lama);
      return { boleh: false, sisa: 0, cobaLagiDetik: Math.max(1, Math.ceil((palingAwal + jendelaMs - kini) / 1000)) };
    }
    lama.push(kini);
    if (catatan.size >= maksKunci && !catatan.has(kunci)) {
      // bersihkan entri basi agar memori tetap kecil di VPS
      for (const [k, v] of catatan) if (!v.some((t) => t > batas)) catatan.delete(k);
      if (catatan.size >= maksKunci) catatan.clear();
    }
    catatan.set(kunci, lama);
    return { boleh: true, sisa: Math.max(0, maks - lama.length), cobaLagiDetik: 0 };
  };
}

/** Ambil IP klien dari header Cloudflare / reverse proxy secara aman. */
export function ipKlien(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  return req.headers.get("x-real-ip")?.trim() || "lokal";
}
