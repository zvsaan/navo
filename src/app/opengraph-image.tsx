import { ImageResponse } from "next/og";

export const alt = "Navo — Perencana Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const MODA_PIL: { label: string; warna: string }[] = [
  { label: "KRL", warna: "#ef4444" },
  { label: "MRT", warna: "#be123c" },
  { label: "LRT", warna: "#f97316" },
  { label: "TransJakarta", warna: "#2563eb" },
  { label: "Mikrotrans", warna: "#0284c7" },
  { label: "Bus Kota", warna: "#10b981" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(135deg, #f4f8ff 0%, #e5f0ff 55%, #d6e8ff 100%)",
          color: "#1e2b45",
          fontFamily: "sans-serif",
          padding: "56px 64px",
          justifyContent: "space-between",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        {/* Dekorasi lingkaran lembut di latar */}
        <div
          style={{
            position: "absolute",
            right: -120,
            top: -120,
            width: 560,
            height: 560,
            borderRadius: "9999px",
            background: "rgba(58, 141, 235, 0.14)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: -80,
            bottom: -140,
            width: 380,
            height: 380,
            borderRadius: "9999px",
            background: "rgba(58, 141, 235, 0.08)",
          }}
        />

        {/* Kolom kiri: Brand, Judul, Deskripsi & Pil Moda */}
        <div style={{ display: "flex", flexDirection: "column", width: "680px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "18px", marginBottom: "28px" }}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: "#3a8deb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 12px 28px rgba(58, 141, 235, 0.3)",
              }}
            >
              <svg width="42" height="42" viewBox="0 0 64 64" fill="none">
                <rect x="14" y="16" width="38" height="28" rx="14" fill="#ffffff" />
                <circle cx="38" cy="30" r="3.5" fill="#1e2b45" />
                <circle cx="46" cy="30" r="3.5" fill="#1e2b45" />
                <path d="M4 25h8M2 31h10M6 37h6" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 38, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>Navo</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: "#1d6fc9", marginTop: 4 }}>
                239 Jalur Resmi · 7.700+ Stasiun & Halte
              </span>
            </div>
          </div>

          <div
            style={{
              fontSize: 48,
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: "-0.03em",
              color: "#142038",
              marginBottom: "20px",
            }}
          >
            Rute KRL, MRT, LRT, TransJakarta & Bus Bodetabek
          </div>

          <div
            style={{
              fontSize: 22,
              lineHeight: 1.45,
              color: "#4b5b76",
              marginBottom: "30px",
            }}
          >
            Rute tercepat & termurah, jadwal resmi GAPEKA, panduan peron transit, tarif Pergub DKI 31/2026, peta wilayah & cuaca BMKG.
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "28px" }}>
            {MODA_PIL.map((m) => (
              <div
                key={m.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "9px 18px",
                  borderRadius: "9999px",
                  background: "#ffffff",
                  boxShadow: "0 4px 12px rgba(30, 43, 69, 0.08)",
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#1e2b45",
                }}
              >
                <div style={{ width: 11, height: 11, borderRadius: "9999px", background: m.warna }} />
                <span>{m.label}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: 20,
              fontWeight: 800,
              color: "#1d6fc9",
            }}
          >
            <span>navo.fauzyy.my.id</span>
            <span style={{ color: "#94a3b8", fontWeight: 600 }}>· Gratis & Siap Offline (PWA)</span>
          </div>
        </div>

        {/* Kolom kanan: Kartu mini peta skematik transit */}
        <div
          style={{
            width: 360,
            height: 490,
            borderRadius: 34,
            background: "#ffffff",
            boxShadow: "0 24px 56px rgba(30, 64, 124, 0.16)",
            padding: "26px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: 10, height: 10, borderRadius: "9999px", background: "#2fb37f" }} />
              <span style={{ fontSize: 16, fontWeight: 800, color: "#1e2b45" }}>Peta Rute Jabodetabek</span>
            </div>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: "9999px",
                background: "#eaf4ff",
                color: "#1d6fc9",
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              LIVE
            </span>
          </div>

          <svg width="308" height="310" viewBox="0 0 308 310" fill="none">
            <rect width="308" height="310" rx="22" fill="#f3f7fc" />
            {/* Garis KRL Bogor */}
            <path d="M168 32 L168 156 L132 192 L132 280" stroke="#ef4444" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            {/* Garis MRT Jakarta */}
            <path d="M110 72 L110 176 L72 214 L72 276" stroke="#be123c" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            {/* Garis KRL Cikarang */}
            <path d="M36 124 L110 124 L168 156 L274 156" stroke="#2563eb" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            {/* Garis LRT */}
            <path d="M168 156 L216 108 L266 108" stroke="#f97316" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            {/* Garis TransJakarta */}
            <path d="M52 214 L244 214 L274 244" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Simpul transit utama */}
            <circle cx="168" cy="156" r="12" fill="#ffffff" stroke="#1e2b45" strokeWidth="5" />
            <circle cx="110" cy="124" r="11" fill="#ffffff" stroke="#1e2b45" strokeWidth="5" />
            <circle cx="110" cy="176" r="9" fill="#ffffff" stroke="#be123c" strokeWidth="4" />
            <circle cx="132" cy="214" r="9" fill="#ffffff" stroke="#1e2b45" strokeWidth="4" />
            <circle cx="216" cy="108" r="8" fill="#ffffff" stroke="#f97316" strokeWidth="4" />
            <circle cx="168" cy="48" r="7" fill="#ffffff" stroke="#ef4444" strokeWidth="4" />
            <circle cx="72" cy="264" r="7" fill="#ffffff" stroke="#be123c" strokeWidth="4" />
            <circle cx="264" cy="156" r="7" fill="#ffffff" stroke="#2563eb" strokeWidth="4" />
          </svg>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 16px",
              borderRadius: 18,
              background: "#eaf4ff",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#1d6fc9" }}>TARIF INTEGRASI DKI</span>
              <span style={{ fontSize: 18, fontWeight: 800, color: "#1e2b45", marginTop: 2 }}>Rp5 rb · Maks Rp10 rb</span>
            </div>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "9999px",
                background: "#3a8deb",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              →
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
