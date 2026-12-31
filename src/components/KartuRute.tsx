"use client";
// Ringkasan rute (chip jalur + total waktu) dan timeline langkah demi langkah.
import { useState } from "react";
import { jalurById, stasiunById, jalurBus, jenisBus, INFO_JENIS_BUS, LABEL_JARINGAN } from "@/lib/jaringan";
import type { Langkah, Rute } from "@/lib/rute";
import { hitungTarif, ongkosKomuter, rupiah } from "@/lib/tarif";
import { cekJamOperasi, rentangJam } from "@/lib/operasional";
import { panduanPindah, panduanStasiun } from "@/lib/panduan-transit";
import { berjadwal } from "@/lib/berjadwal";
import type { Naik, Opsi } from "@/lib/keberangkatan";
import { jamMenit } from "./KartuJadwal";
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

/** Tarif dalam satu baris; rincian per moda, opsi hemat JakLingko, hitung PP/bulanan & sumbernya dibuka saat diketuk. */
export function KartuTarif({ r, waktu, onSumber }: { r: Rute; waktu?: Date; onSumber: () => void }) {
  const t = hitungTarif(r, waktu);
  const km = ongkosKomuter(t);
  const [buka, setBuka] = useState(false);
  return (
    <section className={`kartu-tarif${buka ? " buka" : ""}`} aria-label="Perkiraan tarif">
      <button type="button" className="kartu-tarif-kepala" aria-expanded={buka} onClick={() => setBuka(!buka)}>
        <span>Tarif{adaOjek(r) ? " (tanpa ojek)" : ""}</span>
        <span className="kartu-tarif-nilai">
          {t.jaklingko && <span className="jaklingko-pil">JakLingko {rupiah(t.jaklingko.total)}</span>}
          <b>{t.total === 0 ? "Rp0 (Gratis)" : rupiah(t.total)}</b>
        </span>
        <Ikon nama={buka ? "atas" : "bawah"} ukuran={18} />
      </button>
      {buka && t.jaklingko && (
        <div className="jaklingko-kotak">
          <b>Hemat {rupiah(t.jaklingko.hemat)} pakai Tarif Integrasi Antarmoda</b>
          <small>
            Gabungan {t.jaklingko.moda.join(" + ")} (±{t.jaklingko.km} km) jadi {rupiah(t.jaklingko.batas)} (rumus Rp2.500 + Rp250/km, maks {rupiah(t.jaklingko.maks)} / 3 jam; total perjalanan {rupiah(t.jaklingko.total)}).
          </small>
        </div>
      )}
      {buka && (t.rincian.length > 1 || t.rincian[0]?.catatan) ? (
        <ul>
          {t.rincian.map((x, i) => (
            <li key={i}>
              <ChipJalur id={x.jalur} kecil />
              <span className="kartu-tarif-teks"><b>{x.moda}</b><small>{x.dari} → {x.ke}{x.catatan ? ` · ${x.catatan}` : ""}</small></span>
              <span className="kartu-tarif-rp">{x.rp === 0 ? "Rp0" : rupiah(x.rp)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {buka && t.total > 0 && (
        <div className="tarif-komuter" aria-label="Perkiraan ongkos komuter">
          <div>
            <small>Pulang–pergi (PP)</small>
            <b>{rupiah(km.jaklingkoPp ?? km.pp)}{km.jaklingkoPp !== undefined && <s>{rupiah(km.pp)}</s>}</b>
          </div>
          <div>
            <small>Bulanan ({km.hariKerja} hari kerja)</small>
            <b>{rupiah(km.jaklingkoBulanan ?? km.bulanan)}{km.jaklingkoBulanan !== undefined && <s>{rupiah(km.bulanan)}</s>}</b>
          </div>
          {km.hematBulanan ? <p className="tarif-komuter-hemat">Hemat {rupiah(km.hematBulanan)}/bulan pakai Integrasi Antarmoda</p> : null}
          {km.langganan ? (
            <p className="tarif-komuter-langganan">
              Tips: <b>{km.langganan.nama}</b> {rupiah(km.langganan.harga)}/bln lebih hemat {rupiah(km.langganan.hemat)}/bln (unlimited).
            </p>
          ) : null}
        </div>
      )}
      {buka && (
        <>
          <p className="catatan-kecil">Perkiraan sesuai Pergub DKI 31/2026 (berlaku 2 Jan 2027) & aturan operator. Pakai kartu yang sama saat tap-in/tap-out agar integrasi 3 jam berlaku.</p>
          <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Penjelasan tarif Pergub 31/2026 & panduan kartu</button>
        </>
      )}
    </section>
  );
}

/** Peringatan kalau kereta di rute ini kemungkinan belum / sudah tidak beroperasi (berangkat sekarang).
 *  Jalur yang punya jadwal resmi (KRL, KA Bandara) dilewati: jamnya sudah tampil di KartuJadwal. */
export function KartuJam({ r, waktu, onSumber }: { r: Rute; waktu?: Date; onSumber: () => void }) {
  const peringatan = cekJamOperasi(r, waktu).filter((p) => !berjadwal(p.jalur));
  const jalur = [...new Set(r.langkah.flatMap((l) => (l.jenis === "naik" && !berjadwal(l.jalur) ? [l.jalur] : [])))];
  if (jalur.length === 0 || peringatan.length === 0) return null;
  return (
    <section className="info-jam info-jam--awas" role="alert">
      <span className="info-jam-ikon"><Ikon nama="jam" ukuran={18} /></span>
      <span className="info-jam-teks">
        <b>{peringatan.some((p) => p.jenis === "lewat") ? "Mungkin sudah lewat jam operasi" : "Belum beroperasi"}</b>
        {peringatan.map((p, i) => <small key={i}>{p.pesan}</small>)}
        <small>{jalur.map((id) => `${jalurById(id)!.singkat}: ${rentangJam(id)}`).join(" · ")}</small>
        <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Sumber jam operasi</button>
      </span>
    </section>
  );
}

export function RingkasRute({ r, waktu }: { r: Rute; waktu?: Date }) {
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
  const t = hitungTarif(r, waktu);
  const teksTarif = t.jaklingko ? `${rupiah(t.jaklingko.total)} JakLingko` : t.total === 0 ? "Rp0" : rupiah(t.total);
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
        <span>{r.transit === 0 ? "Langsung" : `${r.transit}× transit`} · {teksTarif}{ojek ? " + ojek" : ""}</span>
      </div>
    </div>
  );
}

/** Bagi kereta di satu pilihan jadwal ke tiap langkah naik berjadwal (urutan sama, satu langkah bisa >1 kereta kalau ganti). */
function jamPerLangkah(r: Rute, jadwal?: Opsi | null): (Naik[] | undefined)[] {
  const out: (Naik[] | undefined)[] = r.langkah.map(() => undefined);
  if (!jadwal) return out;
  const grup: Naik[][] = [];
  for (const n of jadwal.naik) { if (grup.at(-1)?.[0].jalur === n.jalur) grup.at(-1)!.push(n); else grup.push([n]); }
  let g = 0;
  r.langkah.forEach((l, i) => {
    if (l.jenis !== "naik" || !berjadwal(l.jalur) || g >= grup.length) return;
    if (grup[g][0].dari === l.stasiun[0] && grup[g].at(-1)!.ke === l.stasiun.at(-1)) out[i] = grup[g++];
    else g = grup.length; // urutan tidak cocok: berhenti mengisi jam
  });
  return out;
}

export function TimelineRute({ r, jadwal, lewat, dekat, onStasiun }: { r: Rute; jadwal?: Opsi | null; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
  const jam = jamPerLangkah(r, jadwal);
  const tibaAkhir = jam.at(-1)?.at(-1)?.tiba;
  return (
    <ol className="timeline">
      {r.langkah.map((l, i) => {
        // langkah naik terakhir sebelum langkah ini (untuk menampilkan panduan pindah antar-peron/hub)
        let sebelumNaik: Extract<Langkah, { jenis: "naik" }> | undefined;
        for (let k = i - 1; k >= 0; k--) {
          if (r.langkah[k].jenis === "naik") { sebelumNaik = r.langkah[k] as Extract<Langkah, { jenis: "naik" }>; break; }
        }
        return <LangkahItem key={i} l={l} sebelum={r.langkah[i - 1]} sebelumNaik={sebelumNaik} waktu={jam[i]} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />;
      })}
      <li className="tl-selesai"><span className="tl-ikon tl-ikon--selesai"><Ikon nama="lokasi" ukuran={16} /></span><b>Sampai di {r.langkah.at(-1)?.ke}{tibaAkhir !== undefined && <span className="tl-jam">{jamMenit(tibaAkhir)}</span>}</b></li>
    </ol>
  );
}

function LangkahItem({ l, sebelum, sebelumNaik, waktu, lewat, dekat, onStasiun }: { l: Langkah; sebelum?: Langkah; sebelumNaik?: Extract<Langkah, { jenis: "naik" }>; waktu?: Naik[]; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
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
  const jb = jenisBus(j);
  const infoBus = jb ? INFO_JENIS_BUS[jb] : null;
  const menit = waktu ? waktu.at(-1)!.tiba - waktu[0].berangkat : l.menit;
  const tipTransit = sebelumNaik
    ? panduanPindah(sebelumNaik.stasiun.at(-1)!, l.stasiun[0], sebelumNaik.jalur, l.jalur)
    : (() => {
        const hub = panduanStasiun(l.stasiun[0]);
        const p = hub?.peron.find((x) => x.jalur?.includes(l.jalur));
        return hub && p ? { hubId: hub.id, judul: `Peron ${l.dari}`, teks: `${p.lokasi}${p.catatan ? ` · ${p.catatan}` : ""}` } : null;
      })();
  return (
    <li className="tl-naik" style={{ "--warna": j.warna } as React.CSSProperties}>
      <span className="tl-ikon tl-ikon--naik"><Ikon nama={bus ? "bus" : "kereta"} ukuran={16} /></span>
      <div>
        {gantiDiStasiunSama && <p className="tl-pindah"><Ikon nama="pindah" ukuran={14} /> {bus && jalurBus(jalurById(sebelum.jalur)!) ? "Ganti bus" : "Pindah peron"} di {l.dari}</p>}
        {tipTransit && (
          <div className="tl-panduan">
            <Ikon nama="info" ukuran={14} />
            <span><b>{tipTransit.judul}:</b> {tipTransit.teks}</span>
          </div>
        )}
        <div className="tl-kepala">
          <ChipJalur id={l.jalur} />
          <small>{infoBus ? infoBus.label : LABEL_JARINGAN[j.jaringan]}</small>
        </div>
        {infoBus && <p className="tl-tap">{infoBus.caraTap}</p>}
        <StasiunBaris id={l.stasiun[0]} tebal jam={waktu?.[0].berangkat} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />
        <p className="tl-arah">Arah <b>{l.arah}</b> · {waktu ? `KA ${waktu[0].ka}` : `tunggu ±${l.tunggu} mnt`}</p>
        {tengah.length > 0 && (
          <button type="button" className="tl-buka" onClick={() => setBuka(!buka)} aria-expanded={buka}>
            {tengah.length} {bus ? "halte" : "stasiun"} · {menit} mnt <Ikon nama={buka ? "kembali" : "maju"} ukuran={14} className="tl-buka-ikon" />
          </button>
        )}
        {tengah.length === 0 && <p className="tl-arah">Langsung · {menit} mnt</p>}
        {buka && <ul className="tl-tengah">{tengah.map((id) => <StasiunBaris key={id} id={id} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />)}</ul>}
        {waktu?.slice(1).map((n) => (
          <p key={n.ka} className="tl-pindah"><Ikon nama="pindah" ukuran={14} /> Ganti kereta di {stasiunById(n.dari)!.nama} · KA {n.ka} {jamMenit(n.berangkat)}</p>
        ))}
        <StasiunBaris id={l.stasiun.at(-1)!} tebal turun jam={waktu?.at(-1)!.tiba} lewat={lewat} dekat={dekat} onStasiun={onStasiun} />
      </div>
    </li>
  );
}

function StasiunBaris({ id, tebal, turun, jam, lewat, dekat, onStasiun }: { id: string; tebal?: boolean; turun?: boolean; jam?: number; lewat?: Set<string>; dekat?: string | null; onStasiun?: (id: string) => void }) {
  const s = stasiunById(id)!;
  const kelas = ["tl-stasiun", tebal ? "tl-stasiun--ujung" : "", lewat?.has(id) ? "tl-stasiun--lewat" : "", dekat === id ? "tl-stasiun--disini" : ""].join(" ");
  const isi = <>{turun && <span className="tl-turun">Turun</span>}{s.nama}{dekat === id && <span className="tl-disini">Kamu di sini</span>}{jam !== undefined && <span className="tl-jam">{jamMenit(jam)}</span>}</>;
  const Tag = tebal ? "div" : "li";
  return (
    <Tag className={kelas}>
      {onStasiun ? <button type="button" onClick={() => onStasiun(id)}>{isi}</button> : <span>{isi}</span>}
    </Tag>
  );
}
