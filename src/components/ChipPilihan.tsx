"use client";
// Deretan chip pilihan (tab/filter): selebar isinya, bisa digeser ke samping.
// Angka jumlah opsional dan tidak ditampilkan kalau 0 (tidak memberi informasi).
// Dipakai filter jenis kereta (Beranda, Jadwal) dan tab Tersimpan.
export type Pilihan<T extends string> = { id: T; label: string; jumlah?: number };

export default function ChipPilihan<T extends string>({ pilihan, nilai, onUbah, label }: {
  pilihan: readonly Pilihan<T>[];
  nilai: T;
  onUbah: (id: T) => void;
  label: string;
}) {
  return (
    <div className="chip-filter" role="tablist" aria-label={label}>
      {pilihan.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={nilai === p.id} className={nilai === p.id ? "aktif" : ""} onClick={() => onUbah(p.id)}>
          {p.label}{!!p.jumlah && <span>{p.jumlah}</span>}
        </button>
      ))}
    </div>
  );
}
