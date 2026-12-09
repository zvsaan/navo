"use client";
// Tanya rute ke AI. AI hanya membaca maksud & merangkum; rute dihitung program lalu bisa dibuka di peta.
import { useEffect, useRef, useState } from "react";
import type { Rute } from "@/lib/rute";
import type { TitikLabel } from "@/lib/simpanan";
import { RingkasRute } from "../KartuRute";
import Ikon from "../Ikon";
import Kepala from "../Kepala";

type Pesan = {
  peran: "saya" | "ai";
  teks: string;
  asal?: TitikLabel;
  tujuan?: TitikLabel;
  rute?: (Rute & { label: string })[];
  galat?: boolean;
};

const CONTOH = [
  "Dari Lebak Bulus ke Summarecon Mall Kelapa Gading naik apa?",
  "Bogor ke Bandara Soekarno-Hatta",
  "Dari Tangerang ke Blok M",
  "LRT Jabodebek lewat stasiun mana saja?",
];

export default function Tanya({ onLihat, onKembali }: { onLihat: (asal: TitikLabel, tujuan: TitikLabel, aktif: number) => void; onKembali: () => void }) {
  const [masuk, setMasuk] = useState<boolean | null>(null);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [lokasi, setLokasi] = useState<{ lon: number; lat: number } | null>(null);
  const [infoLokasi, setInfoLokasi] = useState("");
  const bawah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/masuk").then((r) => r.json()).then((d: { masuk: boolean }) => setMasuk(d.masuk)).catch(() => setMasuk(false));
  }, []);
  useEffect(() => { bawah.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [pesan, sibuk]);

  async function kirim(isi: string) {
    const t = isi.trim();
    if (!t || sibuk) return;
    const baru: Pesan[] = [...pesan, { peran: "saya", teks: t }];
    setPesan(baru);
    setTeks("");
    setSibuk(true);
    try {
      const res = await fetch("/api/tanya", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ riwayat: baru.filter((p) => !p.galat).map(({ peran, teks }) => ({ peran, teks })).slice(-12), ...(lokasi ? { lokasi } : {}) }),
      });
      const d = await res.json();
      if (res.status === 401) { setMasuk(false); setPesan(pesan); setTeks(t); return; }
      if (!res.ok) setPesan([...baru, { peran: "ai", teks: d.galat ?? "Terjadi kesalahan.", galat: true }]);
      else setPesan([...baru, { peran: "ai", teks: d.teks, asal: d.asal, tujuan: d.tujuan, rute: d.rute }]);
    } catch {
      setPesan([...baru, { peran: "ai", teks: "Tidak bisa terhubung. Cek internetmu.", galat: true }]);
    } finally {
      setSibuk(false);
    }
  }

  function pakaiLokasi() {
    if (lokasi) { setLokasi(null); setInfoLokasi(""); return; }
    setInfoLokasi("Mencari lokasimu…");
    navigator.geolocation?.getCurrentPosition(
      (p) => { setLokasi({ lon: p.coords.longitude, lat: p.coords.latitude }); setInfoLokasi("Lokasi dipakai sebagai titik berangkat kalau kamu tidak menyebut asal."); },
      () => setInfoLokasi("Izin lokasi ditolak atau GPS lemah."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  if (masuk === null) return <div className="isi"><p className="catatan-kecil">Memuat…</p></div>;
  if (!masuk) return <FormMasuk onMasuk={() => setMasuk(true)} onKembali={onKembali} />;

  return (
    <div className="isi isi--chat">
      <Kepala judul="Tanya Rute" onKembali={onKembali} />
      <div className="chat" aria-live="polite">
        {pesan.length === 0 && (
          <div className="chat-sambut">
            <span className="kartu-ai-ikon"><Ikon nama="tanya" ukuran={24} /></span>
            <p>Tulis mau dari mana ke mana. Boleh nama stasiun, mall, kantor, atau kampus.</p>
            <div className="chat-contoh">
              {CONTOH.map((c) => <button key={c} type="button" onClick={() => kirim(c)}>{c}</button>)}
            </div>
          </div>
        )}
        {pesan.map((p, i) => (
          <div key={i} className={`gelembung gelembung--${p.peran}${p.galat ? " gelembung--galat" : ""}`}>
            <p>{p.teks}</p>
            {p.rute && p.asal && p.tujuan && (
              <div className="chat-rute">
                {p.rute.map((r, k) => (
                  <button key={k} type="button" className="chat-rute-kartu" onClick={() => onLihat(p.asal!, p.tujuan!, k)}>
                    <span className="label-pilihan">{r.label}</span>
                    <RingkasRute r={r} />
                    <span className="chat-rute-lihat"><Ikon nama="peta" ukuran={15} /> Lihat di peta</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {sibuk && <div className="gelembung gelembung--ai gelembung--muat"><span /><span /><span /></div>}
        <div ref={bawah} />
      </div>
      <form className="chat-kirim" onSubmit={(e) => { e.preventDefault(); kirim(teks); }}>
        <button type="button" className={`tombol-bulat ${lokasi ? "tombol-bulat--aktif" : ""}`} onClick={pakaiLokasi} aria-pressed={!!lokasi} aria-label="Pakai lokasiku sebagai asal">
          <Ikon nama="arahku" ukuran={19} />
        </button>
        <input value={teks} onChange={(e) => setTeks(e.target.value)} placeholder="Mau ke mana?" aria-label="Pertanyaan rute" maxLength={500} />
        <button type="submit" className="tombol-bulat tombol-bulat--utama" disabled={!teks.trim() || sibuk} aria-label="Kirim"><Ikon nama="kirim" ukuran={19} /></button>
      </form>
      {infoLokasi && <p className="catatan-kecil">{infoLokasi}</p>}
    </div>
  );
}

function FormMasuk({ onMasuk, onKembali }: { onMasuk: () => void; onKembali: () => void }) {
  const [pw, setPw] = useState("");
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);
  return (
    <div className="isi">
      <Kepala judul="Tanya Rute" onKembali={onKembali} />
      <form className="form-masuk" onSubmit={async (e) => {
        e.preventDefault();
        setSibuk(true); setGalat("");
        const r = await fetch("/api/masuk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
        setSibuk(false);
        if (r?.ok) onMasuk(); else setGalat(r ? "Password salah." : "Tidak bisa terhubung.");
      }}>
        <span className="kartu-ai-ikon"><Ikon nama="tanya" ukuran={24} /></span>
        <p>Fitur AI dikunci supaya kuota gratisnya tidak dipakai orang lain. Peta & cari rute tetap bisa dipakai tanpa masuk.</p>
        <label className="label-isian" htmlFor="pw">Password</label>
        <input id="pw" type="password" className="isian" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        {galat && <p className="cari-galat" role="alert">{galat}</p>}
        <button type="submit" className="tombol-utama" disabled={!pw || sibuk}>{sibuk ? "Memeriksa…" : "Masuk"}</button>
      </form>
    </div>
  );
}
