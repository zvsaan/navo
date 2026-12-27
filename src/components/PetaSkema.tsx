"use client";
// Peta rute skematik (gaya peta KRL) yang bisa digeser, dicubit/di-scroll untuk zoom, dan stasiunnya bisa diketuk.
import { useEffect, useRef, useState } from "react";
import data from "@/data/skema.json";
import type { Skema } from "@/lib/skema-tata";
import { jaringan, LABEL_JARINGAN } from "@/lib/jaringan";
import Ikon from "./Ikon";

const skema = data as unknown as Skema;
const [BX1, BY1, BX2, BY2] = skema.batas;
const LEBAR = BX2 - BX1, TINGGI = BY2 - BY1;
const d = (t: [number, number][]) => t.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("");

type Pandang = { x: number; y: number; w: number; h: number };

export default function PetaSkema({ sorot, onSorot, onStasiun, sorotStasiun, waspada }: {
  sorot: string | null;
  onSorot: (id: string | null) => void;
  onStasiun: (id: string) => void;
  sorotStasiun?: string[];
  /** stasiun di area peringatan BMKG (lapisan cuaca menyala) */
  waspada?: Set<string>;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [pandang, setPandang] = useState<Pandang>({ x: BX1, y: BY1, w: LEBAR, h: TINGGI });
  const [legenda, setLegenda] = useState(false);
  const jari = useRef(new Map<number, { x: number; y: number }>());
  const gerak = useRef({ jarak: 0, pindah: 0 });

  // pas layar awal: seluruh peta terlihat
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const pas = () => {
      const r = el.getBoundingClientRect();
      const rasio = r.width / r.height;
      if (r.width < 700) {
        // HP: mulai dari inti kota (Manggarai–Dukuh Atas) supaya nama stasiun terbaca
        const w = Math.min(LEBAR * 0.62, 26), h = w / rasio;
        setPandang({ x: 21 - w / 2, y: 15 - h / 2, w, h });
        return;
      }
      // laptop: seluruh peta dengan sedikit ruang di tepi (tombol zoom & keterangan)
      let w = LEBAR * 1.12, h = TINGGI * 1.1;
      if (w / h < rasio) w = h * rasio; else h = w / rasio;
      setPandang({ x: BX1 - (w - LEBAR) / 2, y: BY1 - (h - TINGGI) / 2, w, h });
    };
    pas();
    const ro = new ResizeObserver(pas);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const keSvg = (cx: number, cy: number, p: Pandang) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: p.x + ((cx - r.left) / r.width) * p.w, y: p.y + ((cy - r.top) / r.height) * p.h };
  };
  const zoom = (faktor: number, cx?: number, cy?: number) => {
    setPandang((p) => {
      const r = svg.current!.getBoundingClientRect();
      const titik = keSvg(cx ?? r.left + r.width / 2, cy ?? r.top + r.height / 2, p);
      const w = Math.min(Math.max(p.w * faktor, 7), LEBAR * 1.6);
      const k = w / p.w;
      return { x: titik.x - (titik.x - p.x) * k, y: titik.y - (titik.y - p.y) * k, w, h: p.h * k };
    });
  };

  const zoomTerbaru = useRef(zoom);
  useEffect(() => { zoomTerbaru.current = zoom; });
  useEffect(() => {
    const el = svg.current!;
    const roda = (e: WheelEvent) => { e.preventDefault(); zoomTerbaru.current(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, []);

  function turun(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    jari.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gerak.current.pindah = 0;
    if (jari.current.size === 2) {
      const [a, b] = [...jari.current.values()];
      gerak.current.jarak = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  function geser(e: React.PointerEvent) {
    const lama = jari.current.get(e.pointerId);
    if (!lama) return;
    const baru = { x: e.clientX, y: e.clientY };
    if (jari.current.size === 1) {
      const r = svg.current!.getBoundingClientRect();
      const dx = baru.x - lama.x, dy = baru.y - lama.y;
      gerak.current.pindah += Math.abs(dx) + Math.abs(dy);
      setPandang((p) => ({ ...p, x: p.x - (dx / r.width) * p.w, y: p.y - (dy / r.height) * p.h }));
    } else if (jari.current.size === 2) {
      jari.current.set(e.pointerId, baru);
      const [a, b] = [...jari.current.values()];
      const jarak = Math.hypot(a.x - b.x, a.y - b.y);
      if (gerak.current.jarak) zoom(gerak.current.jarak / jarak, (a.x + b.x) / 2, (a.y + b.y) / 2);
      gerak.current.jarak = jarak;
      gerak.current.pindah += 10;
      return;
    }
    jari.current.set(e.pointerId, baru);
  }
  function naik(e: React.PointerEvent) {
    jari.current.delete(e.pointerId);
    if (jari.current.size < 2) gerak.current.jarak = 0;
  }
  const ketuk = (id: string) => { if (gerak.current.pindah < 8) onStasiun(id); };

  const redup = (jalur: string) => (sorot && sorot !== jalur ? 0.12 : 1);
  const sorotSet = new Set(sorotStasiun ?? []);

  return (
    <div className="skema">
      <svg ref={svg} className="skema-svg" viewBox={`${pandang.x} ${pandang.y} ${pandang.w} ${pandang.h}`}
        onPointerDown={turun} onPointerMove={geser} onPointerUp={naik} onPointerCancel={naik} role="img" aria-label="Peta rute skematik KRL, MRT, dan LRT Jabodetabek">
        <defs>
          <pattern id="kisi" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".05" fill="var(--skema-kisi)" /></pattern>
        </defs>
        <rect x={BX1 - 50} y={BY1 - 50} width={LEBAR + 100} height={TINGGI + 100} fill="url(#kisi)" />
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {skema.garis.map((g) => (
            <g key={g.id} opacity={redup(g.jalur)}>
              <path d={d(g.titik)} stroke="var(--skema-tepi)" strokeWidth={0.62} />
              <path d={d(g.titik)} stroke={g.warna} strokeWidth={0.36} strokeDasharray={g.jalur === "ka-bandara" ? "0.9 0.35" : undefined} />
            </g>
          ))}
          {skema.jalan.map(([a, b], i) => <path key={i} d={d([a, b])} stroke="var(--redup)" strokeWidth={0.12} strokeDasharray="0.18 0.16" opacity={sorot ? 0.2 : 1} />)}
        </g>
        {skema.stasiun.map((s) => {
          const lewat = s.posisi.length;
          const jalurSt = jaringan.stasiun.find((x) => x.id === s.id)!.jalur;
          const op = sorot && !jalurSt.includes(sorot) ? 0.15 : 1;
          const disorot = sorotSet.has(s.id);
          return (
            <g key={s.id} className="skema-stasiun" opacity={op} onClick={() => ketuk(s.id)}>
              {waspada?.has(s.id) && s.posisi.map((p, i) => <circle key={`w${i}`} cx={p[0]} cy={p[1]} r={0.95} fill="#FF6B8B" opacity={0.3} />)}
              {disorot && s.posisi.map((p, i) => <circle key={`s${i}`} cx={p[0]} cy={p[1]} r={0.75} fill="#4A9FF5" opacity={0.25} />)}
              {s.transit || lewat > 1 ? (
                <>
                  {lewat > 1 && <path d={d(s.posisi as [number, number][])} stroke="var(--teks)" strokeWidth={0.62} strokeLinecap="round" />}
                  {lewat > 1 && <path d={d(s.posisi as [number, number][])} stroke="var(--kartu)" strokeWidth={0.36} strokeLinecap="round" />}
                  {s.posisi.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={0.27} fill="var(--kartu)" stroke="var(--teks)" strokeWidth={0.13} />)}
                </>
              ) : (
                <circle cx={s.posisi[0][0]} cy={s.posisi[0][1]} r={0.19} fill="var(--kartu)" stroke={jaringan.jalur.find((j) => j.id === jalurSt[0])!.warna} strokeWidth={0.12} />
              )}
              <circle cx={s.posisi[0][0]} cy={s.posisi[0][1]} r={0.7} fill="transparent" />
              <text x={s.label.x} y={s.label.y} textAnchor={s.label.anchor} dominantBaseline="central"
                transform={s.label.rot ? `rotate(${s.label.rot} ${s.label.x} ${s.label.y})` : undefined}
                className={`skema-label ${s.ujung || s.transit ? "skema-label--tebal" : ""}`}>{s.label.teks}</text>
            </g>
          );
        })}
      </svg>

      <div className="skema-zoom">
        <button type="button" onClick={() => zoom(0.7)} aria-label="Perbesar"><Ikon nama="tambah" ukuran={20} /></button>
        <button type="button" onClick={() => zoom(1.4)} aria-label="Perkecil"><Ikon nama="kurang" ukuran={20} /></button>
      </div>

      <div className={`skema-legenda ${legenda ? "buka" : ""}`}>
        <button type="button" className="skema-legenda-kepala" onClick={() => setLegenda(!legenda)} aria-expanded={legenda}>
          <Ikon nama="info" ukuran={18} /> Keterangan <Ikon nama={legenda ? "bawah" : "atas"} ukuran={16} className="skema-legenda-panah" />
        </button>
        {legenda && (
          <div className="skema-legenda-isi">
            {(["KRL", "MRT", "LRTJ", "LRTJBD"] as const).map((n) => (
              <div key={n}>
                <small>{LABEL_JARINGAN[n]}</small>
                {jaringan.jalur.filter((j) => j.jaringan === n).map((j) => (
                  <button key={j.id} type="button" className={sorot === j.id ? "aktif" : ""} onClick={() => onSorot(sorot === j.id ? null : j.id)}>
                    <i style={{ background: j.warna }} className={j.id === "ka-bandara" ? "putus" : ""} />{j.nama}
                  </button>
                ))}
              </div>
            ))}
            <div className="skema-simbol">
              <span><svg viewBox="-1 -1 2 2"><circle r=".45" fill="#fff" stroke="#4A9FF5" strokeWidth=".28" /></svg>Stasiun</span>
              <span><svg viewBox="-1 -1 2 2"><circle r=".6" fill="#fff" stroke="#1E2B45" strokeWidth=".3" /></svg>Stasiun transit</span>
              <span><svg viewBox="0 -1 4 2"><path d="M0 0H4" stroke="#7C8BA3" strokeWidth=".3" strokeDasharray=".45 .4" /></svg>Transit jalan kaki</span>
              <span><svg viewBox="0 -1 4 2"><path d="M0 0H4" stroke="#2E2F70" strokeWidth=".7" strokeDasharray="1.2 .5" /></svg>KA Bandara</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
