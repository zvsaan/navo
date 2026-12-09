"use client";
// Ringkasan rute (chip jalur + total waktu) dan timeline langkah demi langkah.
import { useState } from "react";
import { jalurById, stasiunById, jalurBus, LABEL_JARINGAN } from "@/lib/jaringan";
import type { Langkah, Rute } from "@/lib/rute";
import { hitungTarif, rupiah } from "@/lib/tarif";
import { cekJamOperasi, rentangJam } from "@/lib/operasional";
import Ikon from "./Ikon";

/** Rute ini memakai ojek/angkot di salah satu langkahnya? */
export const adaOjek = (r: Rute) => r.langkah.some((l) => l.jenis === "jalan" && l.ojek);
/** Ada langkah yang waktunya kasar (ojek/angkot atau motor sendiri)? Ditandai "±". */
const adaKasar = (r: Rute) => r.langkah.some((l) => l.jenis === "jalan" && (l.ojek || l.motor));
const tampilMeter = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);

export function ChipJalur({ id, kecil }: { id: string; kecil?: boolean }) {
  const j = jalurById(id)!;
  return <span className={`chip-jalur${kecil ? " chip-jalur--kecil" : ""}`}><i style={{ background: j.warna }} />{j.singkat}</span>;
}

/** Rincian perkiraan tarif per moda. */
export function KartuTarif({ r, onSumber }: { r: Rute; onSumber: () => void }) {
  const t = hitungTarif(r);
  return (
    <section className="kartu-tarif" aria-label="Perkiraan tarif">
      <div className="kartu-tarif-kepala">
        <span><Ikon nama="info" ukuran={17} /> Perkiraan tarif</span>
        <b>{rupiah(t.total)}</b>
      </div>
      {t.rincian.length > 1 || t.rincian[0]?.catatan ? (
        <ul>
          {t.rincian.map((x, i) => (
            <li key={i}>
              <ChipJalur id={x.jalur} kecil />
              <span className="kartu-tarif-teks"><b>{x.moda}</b><small>{x.dari} → {x.ke}{x.catatan ? ` · ${x.catatan}` : ""}</small></span>
              <span className="kartu-tarif-rp">{rupiah(x.rp)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="catatan-kecil">{adaOjek(r) && <><b>Belum termasuk ojek/angkot.</b> </>}Dihitung dari aturan tarif yang diberitakan (Des 2026), tiap moda dibayar terpisah. Cek aplikasi resmi sebelum berangkat.</p>
      <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Lihat sumber tarif</button>
    </section>
  );
}

/** Peringatan kalau kereta di rute ini kemungkinan belum / sudah tidak beroperasi (berangkat sekarang). */
export function KartuJam({ r, onSumber }: { r: Rute; onSumber: () => void }) {
  const peringatan = cekJamOperasi(r);
  const jalur = [...new Set(r.langkah.flatMap((l) => (l.jenis === "naik" ? [l.jalur] : [])))];
  if (peringatan.length === 0) {
    return (
      <p className="info-jam info-jam--aman">
        <span className="info-jam-ikon"><Ikon nama="jam" ukuran={18} /></span>
        <span className="info-jam-teks">
          <b>Masih dalam jam operasi kalau berangkat sekarang</b>
          <small>{jalur.map((id) => `${jalurById(id)!.singkat}: ${rentangJam(id)}`).join(" · ")}</small>
        </span>
      </p>
    );
  }
  return (
    <section className="info-jam info-jam--awas" role="alert">
      <span className="info-jam-ikon"><Ikon nama="jam" ukuran={18} /></span>
      <span className="info-jam-teks">
        <b>{peringatan.some((p) => p.jenis === "lewat") ? "Mungkin sudah lewat jam operasi" : "Belum beroperasi"}</b>
        {peringatan.map((p, i) => <small key={i}>{p.pesan}</small>)}
        <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Sumber jam operasi</button>
      </span>
    </section>
  );
}

export function RingkasRute({ r }: { r: Rute }) {
  const naik = r.langkah.filter((l) => l.jenis === "naik");
  const ojek = adaOjek(r), kasar = adaKasar(r);
  const motor = r.langkah.some((l) => l.jenis === "jalan" && l.motor);
  if (naik.length === 0) {
    return (
      <div className="ringkas">
        <div className="ringkas-chip">
          <span className="chip-jalur chip-jalur--kecil"><Ikon nama={ojek || motor ? "motor" : "jalan"} ukuran={13} />{ojek ? "Ojek/angkot" : motor ? "Motor sendiri" : "Jalan kaki"}</span>
        </div>
        <div className="ringkas-info">
          <b>{kasar ? "±" : ""}{r.menit} mnt</b>
          <span>Tanpa kereta</span>
        </div>
      </div>
    );
  }
  return (
    <div className="ringkas">
      <div className="ringkas-chip">
        {naik.map((l, i) => (
          <span key={i} className="ringkas-langkah">
            {i > 0 && <Ikon nama="maju" ukuran={14} className="ringkas-panah" />}
            <ChipJalur id={l.jalur} kecil />
          </span>
        ))}
      </div>
      <div className="ringkas-info">
        <b>{kasar ? "±" : ""}{r.menit} mnt</b>
        <span>{r.transit === 0 ? "Langsung" : `${r.transit}× transit`} · {rupiah(hitungTarif(r).total)}{ojek ? " + ojek" : ""}</span>
      </div>
    </div>
  );
}

export function TimelineRute({ r, lewat, dekat, onStasiun }: { r: Rute; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
  return (
    <ol className="timeline">
      {r.langkah.map((l, i) => (
        <LangkahItem key={i} l={l} sebelum={r.langkah[i - 1]} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />
      ))}
      <li className="tl-selesai"><span className="tl-ikon tl-ikon--selesai"><Ikon nama="lokasi" ukuran={16} /></span><b>Sampai di {r.langkah.at(-1)?.ke}</b></li>
    </ol>
  );
}

function LangkahItem({ l, sebelum, lewat, dekat, onStasiun }: { l: Langkah; sebelum?: Langkah; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
  const [buka, setBuka] = useState(false);
  if (l.jenis === "jalan" && l.motor) {
    return (
      <li className="tl-jalan">
        <span className="tl-ikon"><Ikon nama="motor" ukuran={16} /></span>
        <div>
          <b>Motor sendiri ±{l.menit} mnt{l.meter ? ` · ${tampilMeter(l.meter)}` : ""}</b>
          <p>{l.catatan}. Termasuk ±3 mnt parkir, waktu perkiraan.</p>
        </div>
      </li>
    );
  }
  if (l.jenis === "jalan" && l.ojek) {
    return (
      <li className="tl-jalan">
        <span className="tl-ikon"><Ikon nama="motor" ukuran={16} /></span>
        <div>
          <b>Ojek/angkot ±{l.menit} mnt{l.meter ? ` · ${tampilMeter(l.meter)}` : ""}</b>
          <p>{l.catatan}. Waktu perkiraan, tarif tidak termasuk.</p>
        </div>
      </li>
    );
  }
  if (l.jenis === "jalan") {
    return (
      <li className="tl-jalan">
        <span className="tl-ikon"><Ikon nama="jalan" ukuran={16} /></span>
        <div>
          <b>Jalan kaki {l.menit} mnt{l.meter ? ` · ${tampilMeter(l.meter)}` : ""}</b>
          <p>{l.catatan.startsWith("Jalan kaki") ? l.catatan : `${l.dari} → ${l.ke}. ${l.catatan}`}</p>
        </div>
      </li>
    );
  }
  const j = jalurById(l.jalur)!;
  const tengah = l.stasiun.slice(1, -1);
  const gantiDiStasiunSama = sebelum?.jenis === "naik";
  const bus = jalurBus(j);
  return (
    <li className="tl-naik" style={{ "--warna": j.warna } as React.CSSProperties}>
      <span className="tl-ikon tl-ikon--naik"><Ikon nama={bus ? "bus" : "kereta"} ukuran={16} /></span>
      <div>
        {gantiDiStasiunSama && <p className="tl-pindah"><Ikon nama="pindah" ukuran={14} /> {bus && jalurBus(jalurById(sebelum.jalur)!) ? "Ganti bus" : "Pindah peron"} di {l.dari}</p>}
        <div className="tl-kepala">
          <ChipJalur id={l.jalur} />
          <small>{LABEL_JARINGAN[j.jaringan]}</small>
        </div>
        <StasiunBaris id={l.stasiun[0]} tebal lewat={lewat} dekat={dekat} onStasiun={onStasiun} />
        <p className="tl-arah">Naik arah <b>{l.arah}</b> · tunggu ±{l.tunggu} mnt</p>
        {tengah.length > 0 && (
          <button type="button" className="tl-buka" onClick={() => setBuka(!buka)} aria-expanded={buka}>
            {tengah.length} {bus ? "halte" : "stasiun"} dilewati · {l.menit} mnt <Ikon nama={buka ? "kembali" : "maju"} ukuran={14} className="tl-buka-ikon" />
          </button>
        )}
        {tengah.length === 0 && <p className="tl-arah">Langsung, tanpa berhenti · {l.menit} mnt</p>}
        {buka && <ul className="tl-tengah">{tengah.map((id) => <StasiunBaris key={id} id={id} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />)}</ul>}
        <StasiunBaris id={l.stasiun.at(-1)!} tebal turun lewat={lewat} dekat={dekat} onStasiun={onStasiun} />
      </div>
    </li>
  );
}

function StasiunBaris({ id, tebal, turun, lewat, dekat, onStasiun }: { id: string; tebal?: boolean; turun?: boolean; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
  const s = stasiunById(id)!;
  const kelas = ["tl-stasiun", tebal ? "tl-stasiun--ujung" : "", lewat?.has(id) ? "tl-stasiun--lewat" : "", dekat === id ? "tl-stasiun--disini" : ""].join(" ");
  const isi = <>{turun && <span className="tl-turun">Turun</span>}{s.nama}{dekat === id && <span className="tl-disini">Kamu di sini</span>}</>;
  const Tag = tebal ? "div" : "li";
  return (
    <Tag className={kelas}>
      {onStasiun ? <button type="button" onClick={() => onStasiun(id)}>{isi}</button> : <span>{isi}</span>}
    </Tag>
  );
}
