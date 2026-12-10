import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Aplikasi from "@/components/Aplikasi";
import { AWALAN, dariAlamat, judulLayar } from "@/lib/alamat";

type Props = { params: Promise<{ jalan?: string[] }> };

// Semua alamat halaman (/jadwal, /stasiun/…, /rute?…) memuat aplikasi yang sama;
// halaman yang tampil dibaca dari alamat di browser. Hasilnya statis & di-cache.
export function generateStaticParams() {
  return [{ jalan: [] }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { jalan } = await params;
  const h = dariAlamat(`/${(jalan ?? []).join("/")}`);
  return { title: { absolute: judulLayar(h.tumpuk[h.tumpuk.length - 1], { asal: null, tujuan: null, jalurPeta: null }) } };
}

export default async function Halaman({ params }: Props) {
  const { jalan } = await params;
  if (jalan?.length && !AWALAN.has(jalan[0])) notFound();
  return <Aplikasi />;
}
