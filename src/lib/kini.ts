// Jam "sekarang" untuk komponen klien: dibulatkan ke menit dan bernilai null saat render server,
// supaya HTML server dan klien tidak berbeda (hydration).
import { useMemo, useSyncExternalStore } from "react";

const langganan = (ubah: () => void) => { const t = setInterval(ubah, 15_000); return () => clearInterval(t); };
const menitKini = () => Math.floor(Date.now() / 60_000);

export function useKini(): Date | null {
  const menit = useSyncExternalStore(langganan, menitKini, () => null);
  return useMemo(() => (menit === null ? null : new Date(menit * 60_000)), [menit]);
}
