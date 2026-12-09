// Keadaan kosong: maskot Navo, judul, petunjuk singkat, dan satu tombol aksi (opsional).
import MaskotNavo from "./MaskotNavo";

export default function Kosong({ judul, teks, aksi }: { judul: string; teks: string; aksi?: { label: string; onKlik: () => void } }) {
  return (
    <div className="kosong">
      <span className="kosong-maskot"><MaskotNavo tidur /></span>
      <b>{judul}</b>
      <p>{teks}</p>
      {aksi && <button type="button" className="tombol-lunak kosong-aksi" onClick={aksi.onKlik}>{aksi.label}</button>}
    </div>
  );
}
