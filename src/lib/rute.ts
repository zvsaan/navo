// Pencari rute: Dijkstra pada graf (stasiun × jalur). Hasilnya dihitung program, bukan ditebak AI,
// jadi stasiun & urutannya selalu sesuai data.
import { jaringan, jalurById, stasiunById, stasiunTerdekat, jarak, menitJalan, type Koordinat, type Jalur } from "./jaringan";

export type Titik =
  | { jenis: "stasiun"; id: string }
  | { jenis: "tempat"; nama: string; lon: number; lat: number };

export type Langkah =
  | { jenis: "naik"; jalur: string; dari: string; ke: string; stasiun: string[]; arah: string; menit: number; tunggu: number; meter: number; garis: Koordinat[] }
  | { jenis: "jalan"; dari: string; ke: string; menit: number; meter?: number; catatan: string; garis: Koordinat[] };

export type Rute = { langkah: Langkah[]; menit: number; transit: number; stasiun: number; jalur: string[] };
export type ModeRute = "cepat" | "sedikit";

type Sisi = {
  ke: string; biaya: number;
  naik?: { jalur: string; layanan: number; ruas: number; maju: boolean; menit: number };
  pindah?: { menit: number; catatan: string; tunggu: number };
};

const PINDAH_PERON = 2; // menit pindah peron di stasiun yang sama
const PENALTI_BANDARA = 10; // KA Bandara jarang: utamakan KRL untuk ruas yang sama
const STASIUN_BANDARA = "krl-bandara-soekarno-hatta";
const simpul = (stasiun: string, jalur: string) => `${stasiun}@${jalur}`;
const pisah = (s: string) => s.split("@") as [string, string];

let grafCache: Map<string, Sisi[]> | null = null;

function graf() {
  if (grafCache) return grafCache;
  const g = new Map<string, Sisi[]>();
  const tambah = (dari: string, sisi: Sisi) => { const l = g.get(dari); if (l) l.push(sisi); else g.set(dari, [sisi]); };

  for (const j of jaringan.jalur) {
    j.layanan.forEach((l, li) => {
      for (let i = 0; i < l.stasiun.length - 1; i++) {
        const menit = (l.meter[i] / 1000 / j.kmj) * 60 + j.henti;
        const a = simpul(l.stasiun[i], j.id), b = simpul(l.stasiun[i + 1], j.id);
        tambah(a, { ke: b, biaya: menit, naik: { jalur: j.id, layanan: li, ruas: i, maju: true, menit } });
        tambah(b, { ke: a, biaya: menit, naik: { jalur: j.id, layanan: li, ruas: i, maju: false, menit } });
      }
    });
  }
  // pindah jalur di stasiun yang sama
  for (const s of jaringan.stasiun) {
    for (const ja of s.jalur) for (const jb of s.jalur) {
      if (ja === jb) continue;
      const tunggu = tungguNaik(jalurById(jb)!);
      tambah(simpul(s.id, ja), { ke: simpul(s.id, jb), biaya: PINDAH_PERON + tunggu, pindah: { menit: PINDAH_PERON, catatan: "Pindah peron", tunggu } });
    }
  }
  // jalan kaki antar-stasiun
  for (const t of jaringan.transit) {
    for (const [x, y] of [[t.a, t.b], [t.b, t.a]] as const) {
      const sx = stasiunById(x)!, sy = stasiunById(y)!;
      for (const ja of sx.jalur) for (const jb of sy.jalur) {
        const tunggu = tungguNaik(jalurById(jb)!);
        tambah(simpul(x, ja), { ke: simpul(y, jb), biaya: t.menit + tunggu, pindah: { menit: t.menit, catatan: t.catatan, tunggu } });
      }
    }
  }
  grafCache = g;
  return g;
}

const tungguNaik = (j: Jalur) => j.tunggu + (j.id === "ka-bandara" ? PENALTI_BANDARA : 0);
const tungguAsli = (j: Jalur) => j.tunggu;

/** Antrian prioritas kecil (binary heap). */
class Antrian {
  private d: [number, string][] = [];
  get size() { return this.d.length; }
  push(p: number, v: string) {
    const d = this.d; d.push([p, v]);
    let i = d.length - 1;
    while (i > 0) { const k = (i - 1) >> 1; if (d[k][0] <= d[i][0]) break; [d[k], d[i]] = [d[i], d[k]]; i = k; }
  }
  pop() {
    const d = this.d; const top = d[0]; const last = d.pop()!;
    if (d.length) {
      d[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < d.length && d[l][0] < d[m][0]) m = l;
        if (r < d.length && d[r][0] < d[m][0]) m = r;
        if (m === i) break; [d[m], d[i]] = [d[i], d[m]]; i = m;
      }
    }
    return top;
  }
}

type Awal = { stasiun: string; menitJalan: number; meter: number };

function kandidat(t: Titik): Awal[] {
  if (t.jenis === "stasiun") return [{ stasiun: t.id, menitJalan: 0, meter: 0 }];
  return stasiunTerdekat(t).map(({ s, meter }) => ({ stasiun: s.id, menitJalan: menitJalan(meter), meter: Math.round(meter) }));
}

function namaTitik(t: Titik) {
  return t.jenis === "stasiun" ? stasiunById(t.id)!.nama : t.nama;
}
function koordinatTitik(t: Titik): Koordinat {
  if (t.jenis === "stasiun") { const s = stasiunById(t.id)!; return [s.lon, s.lat]; }
  return [t.lon, t.lat];
}

/** Cari satu rute terbaik. mode "sedikit" memberi penalti besar untuk tiap ganti kereta. */
export function cariRute(asal: Titik, tujuan: Titik, mode: ModeRute = "cepat", hindari: Set<string> = new Set()): Rute | null {
  const g = graf();
  const penaltiPindah = mode === "sedikit" ? 25 : 0;
  const awal = kandidat(asal), akhir = kandidat(tujuan);
  // KA Bandara (tarif khusus, jarang) hanya kalau perjalanan memang ke/dari bandara
  if (![...awal, ...akhir].some((x) => x.stasiun === STASIUN_BANDARA)) hindari = new Set([...hindari, "ka-bandara"]);
  const akhirMap = new Map(akhir.map((a) => [a.stasiun, a]));

  // kalau asal & tujuan sama-sama dekat satu stasiun yang sama → cukup jalan kaki
  const dist = new Map<string, number>();
  const asalnya = new Map<string, { sebelum?: string; sisi?: Sisi; awal?: Awal }>();
  const q = new Antrian();
  for (const a of awal) {
    const s = stasiunById(a.stasiun)!;
    for (const jid of s.jalur) {
      if (hindari.has(jid)) continue;
      const n = simpul(s.id, jid);
      const biaya = a.menitJalan + tungguNaik(jalurById(jid)!);
      if (biaya < (dist.get(n) ?? Infinity)) { dist.set(n, biaya); asalnya.set(n, { awal: a }); q.push(biaya, n); }
    }
  }

  let terbaik: { simpul: string; biaya: number; akhir: Awal } | null = null;
  while (q.size) {
    const [d, n] = q.pop();
    if (d > (dist.get(n) ?? Infinity)) continue;
    if (terbaik && d >= terbaik.biaya) break;
    const [sid] = pisah(n);
    const ak = akhirMap.get(sid);
    if (ak && (!terbaik || d + ak.menitJalan < terbaik.biaya)) terbaik = { simpul: n, biaya: d + ak.menitJalan, akhir: ak };
    for (const sisi of g.get(n) ?? []) {
      if (hindari.has(pisah(sisi.ke)[1])) continue;
      const nd = d + sisi.biaya + (sisi.pindah ? penaltiPindah : 0);
      if (nd < (dist.get(sisi.ke) ?? Infinity)) { dist.set(sisi.ke, nd); asalnya.set(sisi.ke, { sebelum: n, sisi }); q.push(nd, sisi.ke); }
    }
  }
  if (!terbaik) return null;

  // susun balik jalur
  const urut: { n: string; sisi?: Sisi }[] = [];
  let cur: string | undefined = terbaik.simpul;
  let awalDipakai: Awal | undefined;
  while (cur) {
    const info: { sebelum?: string; sisi?: Sisi; awal?: Awal } = asalnya.get(cur)!;
    urut.unshift({ n: cur, sisi: info.sisi });
    if (info.awal) awalDipakai = info.awal;
    cur = info.sebelum;
  }
  return susun(asal, tujuan, urut, awalDipakai!, terbaik.akhir);
}

function arahLayanan(stasiun: string[], ruas: number, maju: boolean) {
  const melingkar = stasiun[0] === stasiun.at(-1);
  const tengah = Math.floor((stasiun.length - 1) / 2);
  const nama = (i: number) => stasiunById(stasiun[i])!.nama;
  if (melingkar) {
    // lin lingkar: putar balik di tengah (mis. Kampung Bandan)
    if (maju) return ruas < tengah ? nama(tengah) : nama(stasiun.length - 1);
    return ruas >= tengah ? nama(tengah) : nama(0);
  }
  return maju ? nama(stasiun.length - 1) : nama(0);
}

function susun(asal: Titik, tujuan: Titik, urut: { n: string; sisi?: Sisi }[], a: Awal, z: Awal): Rute {
  const langkah: Langkah[] = [];
  const sAwal = stasiunById(a.stasiun)!, sAkhir = stasiunById(z.stasiun)!;
  if (asal.jenis === "tempat") {
    langkah.push({ jenis: "jalan", dari: asal.nama, ke: sAwal.nama, menit: a.menitJalan, meter: a.meter, catatan: `Jalan kaki ke Stasiun ${sAwal.nama}`, garis: [koordinatTitik(asal), [sAwal.lon, sAwal.lat]] });
  }
  let tungguBerikut = tungguAsli(jalurById(pisah(urut[0].n)[1])!);
  for (let i = 1; i < urut.length; i++) {
    const { sisi } = urut[i];
    if (!sisi) continue;
    const [dariId] = pisah(urut[i - 1].n), [keId] = pisah(urut[i].n);
    if (sisi.naik) {
      const j = jalurById(sisi.naik.jalur)!;
      const l = j.layanan[sisi.naik.layanan];
      let ruas = l.segmen[sisi.naik.ruas];
      if (!sisi.naik.maju) ruas = [...ruas].reverse();
      const terakhir = langkah.at(-1);
      const arah = arahLayanan(l.stasiun, sisi.naik.ruas, sisi.naik.maju);
      if (terakhir?.jenis === "naik" && terakhir.jalur === j.id) {
        terakhir.ke = stasiunById(keId)!.nama;
        terakhir.stasiun.push(keId);
        terakhir.menit += sisi.naik.menit;
        terakhir.meter += l.meter[sisi.naik.ruas];
        terakhir.arah = arah;
        terakhir.garis.push(...ruas.slice(1));
      } else {
        langkah.push({ jenis: "naik", jalur: j.id, dari: stasiunById(dariId)!.nama, ke: stasiunById(keId)!.nama, stasiun: [dariId, keId], arah, menit: sisi.naik.menit, tunggu: tungguBerikut, meter: l.meter[sisi.naik.ruas], garis: [...ruas] });
      }
    } else if (sisi.pindah) {
      const sd = stasiunById(dariId)!, sk = stasiunById(keId)!;
      tungguBerikut = tungguAsli(jalurById(pisah(urut[i].n)[1])!);
      if (dariId === keId) continue; // pindah peron: cukup tampil sebagai pergantian kereta
      langkah.push({ jenis: "jalan", dari: sd.nama, ke: sk.nama, menit: sisi.pindah.menit, meter: Math.round(jarak(sd, sk)), catatan: sisi.pindah.catatan, garis: [[sd.lon, sd.lat], [sk.lon, sk.lat]] });
    }
  }
  if (tujuan.jenis === "tempat") {
    langkah.push({ jenis: "jalan", dari: sAkhir.nama, ke: tujuan.nama, menit: z.menitJalan, meter: z.meter, catatan: `Jalan kaki ke ${tujuan.nama}`, garis: [[sAkhir.lon, sAkhir.lat], koordinatTitik(tujuan)] });
  }
  for (const l of langkah) if (l.jenis === "naik") l.menit = Math.round(l.menit);
  const naik = langkah.filter((l): l is Extract<Langkah, { jenis: "naik" }> => l.jenis === "naik");
  const menit = langkah.reduce((t, l) => t + l.menit + (l.jenis === "naik" ? l.tunggu : 0), 0);
  return {
    langkah,
    menit: Math.round(menit),
    transit: Math.max(0, naik.length - 1),
    stasiun: naik.reduce((t, l) => t + l.stasiun.length - 1, 0),
    jalur: [...new Set(naik.map((l) => l.jalur))],
  };
}

const kunciRute = (r: Rute) => r.langkah.map((l) => (l.jenis === "naik" ? `${l.jalur}:${l.dari}>${l.ke}` : `j:${l.dari}>${l.ke}`)).join("|");

/** Beberapa pilihan rute: tercepat, paling sedikit transit, dan satu alternatif tanpa jalur utama rute tercepat. */
export function pilihanRute(asal: Titik, tujuan: Titik): (Rute & { label: string })[] {
  const hasil: (Rute & { label: string })[] = [];
  const lihat = new Set<string>();
  const masuk = (r: Rute | null, label: string) => {
    if (!r) return;
    const k = kunciRute(r);
    if (lihat.has(k)) return;
    lihat.add(k);
    hasil.push({ ...r, label });
  };
  const cepat = cariRute(asal, tujuan, "cepat");
  masuk(cepat, "Tercepat");
  masuk(cariRute(asal, tujuan, "sedikit"), "Sedikit transit");
  if (cepat) {
    // alternatif: hindari jalur yang paling lama dinaiki di rute tercepat
    const naik = cepat.langkah.filter((l) => l.jenis === "naik");
    const utama = naik.sort((x, y) => y.menit - x.menit)[0];
    if (utama && naik.length > 1) masuk(cariRute(asal, tujuan, "cepat", new Set([utama.jalur])), "Alternatif");
  }
  return hasil;
}

export { namaTitik, koordinatTitik };
