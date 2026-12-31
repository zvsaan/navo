"use client";
// Semua jalur & detail satu jalur (kepala sederhana, tentang, jam operasi, urutan stasiun).
import { useEffect, useMemo, useState } from "react";
import { jaringan, jalurById, jalurBus, jenisBus, INFO_JENIS_BUS, stasiunById, LABEL_JARINGAN, type Jalur as TJalur } from "@/lib/jaringan";
import { useJalurFavorit } from "@/lib/simpanan";
import { namaPendek } from "@/lib/skema-tata";
import { ChipJalur } from "../KartuRute";
import BarisJalur, { namaTampil, ujungJalur } from "../BarisJalur";
import { DAFTAR_KELOMPOK, LABEL_KELOMPOK, kelompok, type Kelompok } from "@/lib/jadwal";
import Kepala from "../Kepala";
import Ikon from "../Ikon";
import { JAM, rentangJam } from "@/lib/operasional";
import { berjadwal } from "@/lib/berjadwal";
import type { RingkasJalur } from "@/lib/keberangkatan";

type SubTj = "semua" | "brt" | "transjabodetabek" | "nonbrt" | "royaltrans";
const SUB_TJ: { id: SubTj; label: string }[] = [
  { id: "semua", label: "Semua TJ" },
  { id: "brt", label: "BRT" },
  { id: "transjabodetabek", label: "Transjabodetabek" },
  { id: "nonbrt", label: "Non-BRT" },
  { id: "royaltrans", label: "Royaltrans" },
];
const PER_HAL_JALUR = 20;
const normCari = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function cocokSubTj(j: TJalur, sub: SubTj): boolean {
  if (sub === "semua") return true;
  if (sub === "transjabodetabek") return Boolean(j.transjabodetabek);
  const jb = jenisBus(j);
  if (sub === "nonbrt") return jb === "nonbrt" && !j.transjabodetabek;
  return jb === sub;
}

function tagJalur(j: TJalur): string {
  if (j.transjabodetabek) return "Transjabodetabek · ";
  const jb = jenisBus(j);
  return jb ? `${INFO_JENIS_BUS[jb].singkat} · ` : "";
}

/** Semua jalur per moda dengan kotak cari cepat, filter moda, sub-filter TJ (BRT/Transjabodetabek/Non-BRT/Royaltrans), dan pagination. */
export function DaftarJalur({ moda, onJalur, onKembali }: { moda?: Kelompok; onJalur: (id: string) => void; onKembali: () => void }) {
  const [q, setQ] = useState("");
  const [pilihModa, setPilihModa] = useState<"semua" | Kelompok>(moda ?? "semua");
  const [subTj, setSubTj] = useState<SubTj>("semua");
  const [halaman, setHalaman] = useState(1);

  const modaAktif = moda ?? pilihModa;
  const tampilSubTj = modaAktif === "tj";

  const jalurTj = useMemo(() => jaringan.jalur.filter((j) => kelompok(j.id) === "tj"), []);

  const tersaring = useMemo(() => {
    const qTrim = q.trim().toLowerCase();
    const qNorm = normCari(qTrim);
    return jaringan.jalur.filter((j) => {
      if (modaAktif !== "semua" && kelompok(j.id) !== modaAktif) return false;
      if (tampilSubTj && !cocokSubTj(j, subTj)) return false;
      if (!qTrim) return true;
      const ujung = ujungJalur(j.id);
      const gabung = `${j.singkat} ${j.nama} ${ujung}`.toLowerCase();
      return gabung.includes(qTrim) || (qNorm.length > 0 && normCari(gabung).includes(qNorm));
    });
  }, [modaAktif, tampilSubTj, subTj, q]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / PER_HAL_JALUR));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * PER_HAL_JALUR;
  const akhir = Math.min(mulai + PER_HAL_JALUR, tersaring.length);
  const halamanIni = tersaring.slice(mulai, akhir);

  const ubahCari = (v: string) => { setQ(v); setHalaman(1); };
  const ubahModa = (m: "semua" | Kelompok) => { setPilihModa(m); setSubTj("semua"); setHalaman(1); };
  const ubahSubTj = (s: SubTj) => { setSubTj(s); setHalaman(1); };

  return (
    <div className="isi">
      <Kepala judul={moda ? `Jalur ${LABEL_KELOMPOK[moda]}` : "Semua Jalur"} onKembali={onKembali} />

      <div className="jalur-filter-susun">
        <div className="papan-cari-kotak">
          <Ikon nama="cari" ukuran={18} />
          <input
            value={q}
            onChange={(e) => ubahCari(e.target.value)}
            placeholder="Cari kode atau tujuan (mis. P11, JAK.79, Bogor)"
            aria-label="Cari jalur transportasi"
          />
          {q && (
            <button type="button" className="cari-hapus" onClick={() => ubahCari("")} aria-label="Hapus pencarian">
              <Ikon nama="tutup" ukuran={16} />
            </button>
          )}
        </div>

        {!moda && (
          <div className="chip-filter" role="tablist" aria-label="Filter moda jalur">
            <button type="button" role="tab" aria-selected={pilihModa === "semua"} className={pilihModa === "semua" ? "aktif" : ""} onClick={() => ubahModa("semua")}>
              Semua <span>{jaringan.jalur.length}</span>
            </button>
            {DAFTAR_KELOMPOK.map((k) => {
              const jml = jaringan.jalur.filter((j) => kelompok(j.id) === k).length;
              return (
                <button key={k} type="button" role="tab" aria-selected={pilihModa === k} className={pilihModa === k ? "aktif" : ""} onClick={() => ubahModa(k)}>
                  {LABEL_KELOMPOK[k]} <span>{jml}</span>
                </button>
              );
            })}
          </div>
        )}

        {tampilSubTj && (
          <div className="chip-filter chip-filter--sub" role="tablist" aria-label="Filter jenis layanan TransJakarta">
            {SUB_TJ.map((s) => {
              const jml = jalurTj.filter((j) => cocokSubTj(j, s.id)).length;
              return (
                <button key={s.id} type="button" role="tab" aria-selected={subTj === s.id} className={subTj === s.id ? "aktif" : ""} onClick={() => ubahSubTj(s.id)}>
                  {s.label} <span>{jml}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {tersaring.length === 0 ? (
        <div className="kosong">
          <b>Jalur tidak ditemukan</b>
          <p>Coba kata kunci lain seperti nomor koridor (1, 13E, P11, JAK.07) atau nama tujuan.</p>
          <button type="button" className="tombol-lunak kosong-aksi" onClick={() => { ubahCari(""); ubahSubTj("semua"); }}>
            Reset filter
          </button>
        </div>
      ) : (
        <section className="seksi">
          <div className="sumber-subjudul-baris">
            <h2 className="sumber-subjudul">
              {q.trim() ? `Hasil pencarian` : modaAktif === "semua" ? "Daftar jalur" : LABEL_KELOMPOK[modaAktif]}
            </h2>
            <span className="sumber-hitung">{tersaring.length} jalur</span>
          </div>
          <ul className="jd-daftar">
            {halamanIni.map((j) => (
              <li key={j.id}>
                <BarisJalur
                  id={j.id}
                  onBuka={() => onJalur(j.id)}
                  keterangan={`${tagJalur(j)}${ujungJalur(j.id)} · ${j.urutan.length} ${j.jaringan === "TJ" ? "halte" : "stasiun"}`}
                />
              </li>
            ))}
          </ul>
          {totalHalaman > 1 && (
            <nav className="paginasi" aria-label="Navigasi halaman jalur">
              <button type="button" className="paginasi-btn" disabled={hal <= 1} onClick={() => setHalaman(hal - 1)} aria-label="Halaman sebelumnya">
                <Ikon nama="kembali" ukuran={15} />
                <span>Sebelumnya</span>
              </button>
              <span className="paginasi-info" aria-live="polite">
                <b>{hal} / {totalHalaman}</b>
                <small>{mulai + 1}–{akhir} dari {tersaring.length}</small>
              </span>
              <button type="button" className="paginasi-btn" disabled={hal >= totalHalaman} onClick={() => setHalaman(hal + 1)} aria-label="Halaman berikutnya">
                <span>Berikutnya</span>
                <Ikon nama="maju" ukuran={15} />
              </button>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}

export function ujungLayanan(j: TJalur) {
  const s = j.layanan[0].stasiun;
  return s[0] === s.at(-1) ? s[Math.floor((s.length - 1) / 2)] : s.at(-1)!;
}

type Bagian = { judul?: string; stasiun: string[]; kembaliKe?: string };
function bagianJalur(j: TJalur): Bagian[] {
  const [utama, ...cabang] = j.layanan;
  const daftarUtama = [...new Set(utama.stasiun)];
  const hasil: Bagian[] = [];
  if (utama.stasiun[0] === utama.stasiun.at(-1)) {
    const sampai = utama.stasiun.indexOf(daftarUtama.at(-1)!);
    hasil.push({ stasiun: daftarUtama, kembaliKe: utama.stasiun[sampai + 1] });
  } else hasil.push({ stasiun: daftarUtama });
  for (const c of cabang) {
    const baru = c.stasiun.filter((s) => !daftarUtama.includes(s));
    if (!baru.length) continue;
    const dari = c.stasiun[c.stasiun.indexOf(baru[0]) - 1];
    // bus: layanan lain = arah sebaliknya, yang haltenya kadang beda (bukan cabang)
    const judul = j.searah ? `Hanya arah ke ${namaPendek(stasiunById(c.stasiun.at(-1)!)!.nama)}` : `Cabang dari ${namaPendek(stasiunById(dari)?.nama ?? "")}`;
    hasil.push({ judul, stasiun: dari ? [dari, ...baru] : baru });
  }
  return hasil;
}

const jamM = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

/** Ringkasan dari jadwal resmi; data jadwal (±170 KB) baru dimuat untuk jalur berjadwal. */
function useRingkas(id: string) {
  const [r, setR] = useState<{ id: string; isi: RingkasJalur | null } | null>(null);
  useEffect(() => {
    if (!berjadwal(id)) return;
    let batal = false;
    import("@/lib/keberangkatan").then((m) => { if (!batal) setR({ id, isi: m.ringkasJalur(id) }); });
    return () => { batal = true; };
  }, [id]);
  return r?.id === id ? r.isi : null;
}

function KartuJadwalJalur({ r, onSumber }: { r: RingkasJalur; onSumber: () => void }) {
  const tiap = (a: number | null, b: number | null) => (a === null ? "–" : b === null || a === b ? `${a} mnt` : `${Math.min(a, b)}–${Math.max(a, b)} mnt`);
  return (
    <div className="ringkas-jadwal">
      <div className="ringkas-kepala">
        <b>Jadwal resmi</b>
        <button type="button" className="pilih-jam-sumber" onClick={onSumber}>Sumber</button>
      </div>
      {r.arah.map((a) => (
        <div key={a.ke} className="ringkas-arah">
          <b className="ringkas-ke">ke {namaPendek(stasiunById(a.ke)!.nama)}</b>
          <div className="ringkas-angka">
            <span><small>Pertama</small><b>{jamM(a.pertama.jam)}</b><small>{namaPendek(stasiunById(a.pertama.dari)!.nama)}</small></span>
            <span><small>Terakhir</small><b>{jamM(a.terakhir.jam)}</b><small>{namaPendek(stasiunById(a.terakhir.dari)!.nama)}</small></span>
            <span><small>Tiap</small><b>{tiap(a.sibuk, a.siang)}</b><small>sibuk–siang</small></span>
          </div>
        </div>
      ))}
      <small className="ringkas-catatan">{r.kerja} perjalanan per hari kerja{r.libur < r.kerja ? ` · ${r.libur} di Sabtu/Minggu` : ""}</small>
    </div>
  );
}

export function DetailJalur({ id, onKembali, onStasiun, onPeta, onSumber }: { id: string; onKembali: () => void; onStasiun: (id: string) => void; onPeta: () => void; onSumber: () => void }) {
  const j = jalurById(id)!;
  const [fav, aturFav] = useJalurFavorit();
  const [semua, setSemua] = useState(false);
  const suka = fav.includes(id);
  const ringkas = useRingkas(id);
  const jamOperasi = ringkas
    ? `${jamM(Math.min(...ringkas.arah.map((a) => a.pertama.jam)))}–${jamM(Math.max(...ringkas.arah.map((a) => a.terakhir.jam)))}`
    : rentangJam(id);
  const km = j.layanan[0].meter.reduce((a, b) => a + b, 0) / 1000;
  const awal = namaPendek(stasiunById(j.layanan[0].stasiun[0])!.nama), akhir = namaPendek(stasiunById(ujungLayanan(j))!.nama);
  const transitJalan = new Map<string, string[]>();
  for (const t of jaringan.transit) for (const [x, y] of [[t.a, t.b], [t.b, t.a]]) transitJalan.set(x, [...(transitJalan.get(x) ?? []), y]);
  const titikTransit = j.urutan.filter((sid) => stasiunById(sid)!.jalur.length > 1 || transitJalan.has(sid));
  const bagian = bagianJalur(j);
  const melingkar = !!bagian[0].kembaliKe;
  const bus = jalurBus(j);
  const jb = jenisBus(j);
  const infoBus = jb ? INFO_JENIS_BUS[jb] : null;
  const satuan = bus ? "halte" : "stasiun";

  return (
    <div className="detail">
      <div className="detail-lembar">
        <Kepala judul="" onKembali={onKembali} kanan={<button type="button" className="tombol-bulat" onClick={onPeta} aria-label="Lihat di peta"><Ikon nama="peta" /></button>} />
        <h1 className="detail-judul">{namaTampil(id)}</h1>
        <div className="detail-meta">
          <span><i style={{ background: j.warna }} />{infoBus ? infoBus.label : LABEL_JARINGAN[j.jaringan]}</span>
          <span><Ikon nama={bus ? "bus" : "kereta"} ukuran={15} />{j.urutan.length} {satuan}</span>
          {jamOperasi && <span><Ikon nama="jam" ukuran={15} />{jamOperasi}</span>}
        </div>

        <section className="seksi">
          <h2 className="judul-seksi">Tentang</h2>
          <p className="paragraf">
            {melingkar
              ? `Lin melingkar dari ${awal} lewat ${akhir} lalu kembali, sepanjang ±${Math.round(km)} km.`
              : `Menghubungkan ${awal} dan ${akhir} sepanjang ±${Math.round(km)} km.`}{" "}
            Ada {titikTransit.length} titik transit ke jalur lain. Ujung ke ujung ±{Math.round((km / j.kmj) * 60)} menit{berjadwal(id) ? "." : <>, {jb === "mikrotrans" ? "angkot" : bus ? "bus" : "kereta"} datang tiap ±{j.tunggu * 2} menit (perkiraan).</>}
          </p>
          {infoBus && (
            <div className="info-jam">
              <span className="info-jam-ikon"><Ikon nama="bus" ukuran={18} /></span>
              <span className="info-jam-teks"><b>{infoBus.label}</b><small>{infoBus.caraTap}</small></span>
            </div>
          )}
          {ringkas && <KartuJadwalJalur r={ringkas} onSumber={onSumber} />}
          {JAM[id] && !berjadwal(id) && (
            <div className="info-jam">
              <span className="info-jam-ikon"><Ikon nama="jam" ukuran={18} /></span>
              <span className="info-jam-teks"><b>Jam operasi {rentangJam(id)}</b><small>{JAM[id].catatan}</small></span>
            </div>
          )}
          <button type="button" className="tautan-sumber" onClick={onSumber}><Ikon nama="buku" ukuran={15} /> Sumber data & jam operasi</button>
        </section>

        {bagian.map((b, bi) => {
          const tampil = semua || bi > 0 ? b.stasiun : b.stasiun.slice(0, 8);
          return (
            <section key={bi} className="seksi">
              <h2 className="judul-seksi">{b.judul ?? `Daftar ${satuan}`}</h2>
              <ol className="garis-stasiun" style={{ "--warna": j.warna } as React.CSSProperties}>
                {tampil.map((sid, i) => {
                  const s = stasiunById(sid)!;
                  const lain = s.jalur.filter((x) => x !== j.id);
                  const jalanJalur = (transitJalan.get(sid) ?? []).flatMap((x) => stasiunById(x)!.jalur).filter((x, k, a) => a.indexOf(x) === k && !lain.includes(x) && x !== j.id);
                  const ujung = i === 0 || (i === b.stasiun.length - 1 && !b.kembaliKe);
                  return (
                    <li key={sid} className={`${ujung ? "ujung" : ""} ${lain.length || jalanJalur.length ? "transit" : ""}`}>
                      <button type="button" onClick={() => onStasiun(sid)}>
                        <span className="gs-nama">{s.nama}{s.kode && !bus && <small>{s.kode}</small>}</span>
                        {(lain.length > 0 || jalanJalur.length > 0) && (
                          <span className="gs-transit">
                            {lain.map((x) => <ChipJalur key={x} id={x} kecil />)}
                            {jalanJalur.map((x) => <span key={x} className="gs-jalan"><Ikon nama="jalan" ukuran={12} /><ChipJalur id={x} kecil /></span>)}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {!semua && bi === 0 && b.stasiun.length > 8 && (
                <button type="button" className="tombol-lunak" onClick={() => setSemua(true)}>Tampilkan {b.stasiun.length - 8} {satuan} lagi</button>
              )}
              {b.kembaliKe && (semua || b.stasiun.length <= 8) && <p className="catatan-kecil gs-kembali">↺ Lin melingkar: kembali ke {stasiunById(b.kembaliKe)!.nama}</p>}
            </section>
          );
        })}
      </div>

      <div className="bawah-lengket bawah-aksi">
        <button type="button" className={`tombol-simpan ${suka ? "aktif" : ""}`} aria-pressed={suka} aria-label={suka ? "Hapus dari tersimpan" : "Simpan jalur"}
          onClick={() => aturFav((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}>
          <Ikon nama="simpan" isi={suka} />
        </button>
        <button type="button" className="tombol-utama" onClick={onPeta}>Lihat di peta</button>
      </div>
    </div>
  );
}
