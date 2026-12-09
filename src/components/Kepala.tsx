// Kepala halaman: tombol kembali bulat + judul di tengah (gaya referensi).
import Ikon from "./Ikon";

export default function Kepala({ judul, onKembali, kanan }: { judul: string; onKembali?: () => void; kanan?: React.ReactNode }) {
  return (
    <header className="kepala">
      {onKembali ? <button type="button" className="tombol-bulat" onClick={onKembali} aria-label="Kembali"><Ikon nama="kembali" /></button> : <span className="kepala-kosong" />}
      <h1>{judul}</h1>
      {kanan ?? <span className="kepala-kosong" />}
    </header>
  );
}
