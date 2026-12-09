"use client";
// Animasi pembuka aplikasi Navo (60fps SVG shape-morphing):
// Maskot Speedy Dash melesat masuk, mengedip, mundur mengambil ancang-ancang,
// menyapu munculnya huruf "n a v", lalu me-morph halus menjadi huruf "o"
// sebelum tirai biru naik membuka beranda aplikasi.
import { useEffect, useRef, useState } from "react";

const R = 48; // setengah tinggi x-height huruf (96px)
const DASH_START_X = -34;
const DASH_RIGHT_CX = 32;

// 5 segmen cubic Bezier sisi kiri maskot Speedy Dash (bawah → atas)
const DASH_SEGS: readonly [number, number, number, number, number, number][] = [
  [-45.8, 48.0, -45.8, 30.1, -30.0, 30.1],
  [-17.2, 30.1, -17.2, 10.4, -42.0, 10.4],
  [-59.5, 10.4, -59.5, -10.4, -42.0, -10.4],
  [-17.2, -10.4, -17.2, -30.1, -30.0, -30.1],
  [-45.8, -30.1, -45.8, -48.0, -34.0, -48.0],
];

// 5 segmen cubic Bezier setengah lingkaran kiri (radius R) untuk morph sempurna ke huruf "o"
const CIRCLE_SEGS: readonly [number, number, number, number, number, number][] = (() => {
  const segs: [number, number, number, number, number, number][] = [];
  const steps = 5;
  const dTheta = Math.PI / steps;
  const k = (4 / 3) * Math.tan(dTheta / 4) * R;
  for (let i = 0; i < steps; i++) {
    const a0 = Math.PI / 2 + i * dTheta;
    const a1 = a0 + dTheta;
    const x0 = Math.cos(a0) * R;
    const y0 = Math.sin(a0) * R;
    const x1 = Math.cos(a1) * R;
    const y1 = Math.sin(a1) * R;
    segs.push([
      x0 - Math.sin(a0) * k,
      y0 + Math.cos(a0) * k,
      x1 + Math.sin(a1) * k,
      y1 - Math.cos(a1) * k,
      x1,
      y1,
    ]);
  }
  return segs;
})();

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number, s = 1.7) => {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};
const prog = (time: number, start: number, end: number) => clamp01((time - start) / (end - start));

function bangunPathMorph(m: number): string {
  const startX = lerp(DASH_START_X, 0, m);
  const rightCx = lerp(DASH_RIGHT_CX, 0, m);
  let d = `M ${startX.toFixed(2)} ${(-R).toFixed(2)} L ${rightCx.toFixed(2)} ${(-R).toFixed(2)} A ${R} ${R} 0 0 1 ${rightCx.toFixed(2)} ${R.toFixed(2)} L ${startX.toFixed(2)} ${R.toFixed(2)} `;
  for (let i = 0; i < 5; i++) {
    const a = DASH_SEGS[i];
    const b = CIRCLE_SEGS[i];
    d += `C ${lerp(a[0], b[0], m).toFixed(2)} ${lerp(a[1], b[1], m).toFixed(2)}, ${lerp(a[2], b[2], m).toFixed(2)} ${lerp(a[3], b[3], m).toFixed(2)}, ${lerp(a[4], b[4], m).toFixed(2)} ${lerp(a[5], b[5], m).toFixed(2)} `;
  }
  return d + "Z";
}

const PATH_AWAL = bangunPathMorph(0);
const PATH_LINGKARAN = bangunPathMorph(1);
const TOTAL_DURASI = 2480;

export default function SplashNavo() {
  const [selesai, setSelesai] = useState(false);

  const layarRef = useRef<HTMLDivElement>(null);
  const mascotPosRef = useRef<SVGGElement>(null);
  const mascotSqRef = useRef<SVGGElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const pill1Ref = useRef<SVGRectElement>(null);
  const pill2Ref = useRef<SVGRectElement>(null);
  const pill3Ref = useRef<SVGRectElement>(null);
  const eyeLRef = useRef<SVGRectElement>(null);
  const eyeRRef = useRef<SVGRectElement>(null);
  const eyesWrapRef = useRef<SVGGElement>(null);
  const charNRef = useRef<SVGGElement>(null);
  const charARef = useRef<SVGGElement>(null);
  const charVRef = useRef<SVGGElement>(null);
  const wind1Ref = useRef<SVGRectElement>(null);
  const wind2Ref = useRef<SVGRectElement>(null);
  const wind3Ref = useRef<SVGRectElement>(null);
  const pulseRef = useRef<SVGCircleElement>(null);
  const lewatiRef = useRef(false);

  useEffect(() => {
    const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (kurangiGerak) {
      // Tampilkan langsung lockup akhir nav[o] lalu tutup lembut tanpa gerak berlebih
      bodyRef.current?.setAttribute("d", PATH_LINGKARAN);
      mascotPosRef.current?.setAttribute("transform", "translate(474 280) scale(1)");
      charNRef.current?.setAttribute("opacity", "1");
      charARef.current?.setAttribute("opacity", "1");
      charVRef.current?.setAttribute("opacity", "1");
      [pill1Ref.current, pill2Ref.current, pill3Ref.current].forEach((p) => p?.setAttribute("opacity", "0"));
      eyeLRef.current?.setAttribute("x", "-14.5");
      eyeRRef.current?.setAttribute("x", "8.5");
      const t = window.setTimeout(() => setSelesai(true), 450);
      return () => window.clearTimeout(t);
    }

    const aturHuruf = (el: SVGGElement | null, p: number) => {
      if (!el) return;
      if (p <= 0) {
        el.setAttribute("opacity", "0");
        el.setAttribute("transform", "translate(-18 14)");
        return;
      }
      const e = easeOutBack(p, 1.35);
      el.setAttribute("opacity", clamp01(p * 2.2).toFixed(3));
      el.setAttribute("transform", `translate(${lerp(-18, 0, e).toFixed(2)} ${lerp(14, 0, e).toFixed(2)})`);
    };

    const aturAngin = (el: SVGRectElement | null, t: number, mulai: number, dur: number, y: number) => {
      if (!el) return;
      const p = prog(t, mulai, mulai + dur);
      if (p <= 0 || p >= 1) {
        el.setAttribute("opacity", "0");
        return;
      }
      el.setAttribute("x", lerp(680, -200, easeOutExpo(p)).toFixed(1));
      el.setAttribute("y", String(y));
      el.setAttribute("opacity", Math.sin(p * Math.PI).toFixed(3));
    };

    let rafId = 0;
    let mulaiTs = 0;
    let waktuLewati: number | null = null;

    const gambarFrame = (t: number) => {
      aturAngin(wind1Ref.current, t, 50, 420, 162);
      aturAngin(wind2Ref.current, t, 110, 460, 384);
      aturAngin(wind3Ref.current, t, 165, 390, 294);

      let x = 320;
      let y = 280;
      let sc = 1.52;
      let sx = 1;
      let sy = 1;
      let skew = 0;
      let morph = 0;
      let pillOff = 0;
      let pillOp = 1;
      let pillSc = 1;
      let eyeScaleY = 1;
      let eyeLookX = 0;

      if (t < 440) {
        // 1. Melesat masuk dari kiri dengan squash & stretch
        const p = prog(t, 0, 440);
        x = lerp(-180, 320, easeOutBack(p, 1.15));
        sx = 1 + 0.28 * (1 - p) - 0.14 * Math.max(0, Math.sin((p - 0.65) * 9));
        sy = 1 / sx;
        skew = -9 * (1 - p);
        pillOff = lerp(-55, 0, easeOutExpo(p));
        pillOp = clamp01(p * 3);
      } else if (t < 760) {
        // 2. Stabil di tengah + kedip imut + melirik ke kanan
        const settleP = prog(t, 440, 570);
        sx = lerp(0.94, 1, easeOutExpo(settleP));
        sy = 1 / sx;
        const bp = prog(t, 530, 660);
        if (bp > 0 && bp < 1) eyeScaleY = 1 - 0.88 * Math.sin(bp * Math.PI);
        eyeLookX = lerp(0, 4.5, easeInOutCubic(prog(t, 660, 760)));
      } else if (t < 950) {
        // 3. Ancang-ancang mundur ke kiri
        const p = prog(t, 760, 950);
        const e = easeInOutCubic(p);
        x = lerp(320, 148, e);
        sc = lerp(1.52, 1.18, e);
        sx = lerp(1, 0.9, Math.sin(p * Math.PI));
        sy = 1 / sx;
        skew = lerp(0, 6, Math.sin(p * Math.PI));
        eyeLookX = 5;
      } else if (t < 1560) {
        // 4. Sapuan utama: menarik muncul "n a v" lalu me-morph halus jadi huruf "o" di x=474
        const p = prog(t, 950, 1560);
        x = lerp(148, 474, easeOutBack(p, 0.95));
        sc = lerp(1.18, 1.0, easeOutExpo(p));

        if (p < 0.55) {
          const sp = p / 0.55;
          sx = 1 + 0.24 * Math.sin(sp * Math.PI);
          sy = 1 / sx;
          skew = -8 * Math.sin(sp * Math.PI);
        } else {
          const lp = (p - 0.55) / 0.45;
          sx = 1 - 0.14 * Math.sin(lp * Math.PI) * (1 - lp);
          sy = 1 / sx;
          skew = 4 * Math.sin(lp * Math.PI) * (1 - lp);
        }

        morph = easeInOutCubic(prog(p, 0.42, 0.94));
        const tuckP = prog(p, 0.4, 0.8);
        pillOff = lerp(-18, 52, easeInOutCubic(tuckP));
        pillSc = lerp(1, 0.25, tuckP);
        pillOp = 1 - clamp01(tuckP * 1.25);
        eyeLookX = lerp(5, 0, easeInOutCubic(prog(p, 0.65, 1.0)));
      } else {
        // 5. Lockup akhir "nav[o]" dengan kedipan ceria + lompatan halus
        x = 474;
        sc = 1.0;
        morph = 1;
        pillOp = 0;
        const bp = prog(t, 1660, 1800);
        if (bp > 0 && bp < 1) eyeScaleY = 1 - 0.88 * Math.sin(bp * Math.PI);
        const hopP = prog(t, 1640, 1850);
        if (hopP > 0 && hopP < 1) y = 280 - 6 * Math.sin(hopP * Math.PI);
      }

      // Munculkan huruf n, a, v tepat di belakang jalur sapuan maskot
      aturHuruf(charNRef.current, prog(t, 995, 1245));
      aturHuruf(charARef.current, prog(t, 1085, 1335));
      aturHuruf(charVRef.current, prog(t, 1175, 1425));

      // Cincin lembut saat mendarat jadi huruf "o"
      const ringP = prog(t, 1420, 1840);
      if (pulseRef.current) {
        if (ringP > 0 && ringP < 1) {
          pulseRef.current.setAttribute("r", lerp(46, 92, easeOutExpo(ringP)).toFixed(1));
          pulseRef.current.setAttribute("opacity", ((1 - ringP) * 0.42).toFixed(3));
        } else {
          pulseRef.current.setAttribute("opacity", "0");
        }
      }

      bodyRef.current?.setAttribute("d", bangunPathMorph(morph));

      const eyeLx = lerp(18, -14.5, morph) + eyeLookX;
      const eyeRx = lerp(45.5, 8.5, morph) + eyeLookX;
      const eyeW = lerp(7.2, 8.2, morph);
      const eyeH = lerp(11.5, 14.5, morph);
      const eyeY = lerp(-11, -7.5, morph);
      const eyeRxCorner = (eyeW / 2).toFixed(2);

      if (eyeLRef.current && eyeRRef.current) {
        eyeLRef.current.setAttribute("x", eyeLx.toFixed(2));
        eyeLRef.current.setAttribute("y", eyeY.toFixed(2));
        eyeLRef.current.setAttribute("width", eyeW.toFixed(2));
        eyeLRef.current.setAttribute("height", eyeH.toFixed(2));
        eyeLRef.current.setAttribute("rx", eyeRxCorner);

        eyeRRef.current.setAttribute("x", eyeRx.toFixed(2));
        eyeRRef.current.setAttribute("y", eyeY.toFixed(2));
        eyeRRef.current.setAttribute("width", eyeW.toFixed(2));
        eyeRRef.current.setAttribute("height", eyeH.toFixed(2));
        eyeRRef.current.setAttribute("rx", eyeRxCorner);
      }

      const eyeMidY = eyeY + eyeH / 2;
      eyesWrapRef.current?.setAttribute(
        "transform",
        `translate(0 ${eyeMidY.toFixed(2)}) scale(1 ${eyeScaleY.toFixed(3)}) translate(0 ${(-eyeMidY).toFixed(2)})`,
      );

      [pill1Ref.current, pill2Ref.current, pill3Ref.current].forEach((pEl, idx) => {
        if (!pEl) return;
        const lag = idx === 1 ? -7 : idx === 2 ? -3 : 0;
        pEl.setAttribute("opacity", pillOp.toFixed(3));
        pEl.setAttribute("transform", `translate(${(pillOff + lag * (1 - morph)).toFixed(1)} 0) scale(${pillSc.toFixed(3)} 1)`);
      });

      mascotPosRef.current?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${sc.toFixed(3)})`);
      mascotSqRef.current?.setAttribute("transform", `skewX(${skew.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`);

      // Tirai biru melengkung naik membuka aplikasi
      const exitP = prog(t, 1980, TOTAL_DURASI);
      if (layarRef.current) {
        if (exitP > 0) {
          const e = easeInOutCubic(exitP);
          layarRef.current.style.transform = `translateY(${(-104 * e).toFixed(2)}%)`;
          layarRef.current.style.borderRadius = `0 0 ${(44 * e).toFixed(1)}px ${(44 * e).toFixed(1)}px`;
        } else {
          layarRef.current.style.transform = "translateY(0%)";
          layarRef.current.style.borderRadius = "0";
        }
      }
    };

    const jalan = (ts: number) => {
      if (!mulaiTs) mulaiTs = ts;
      const t = ts - mulaiTs;

      // Jika pengguna mengetuk layar untuk melewati splash, percepat langsung ke transisi keluar
      if (lewatiRef.current) {
        if (waktuLewati === null) waktuLewati = ts;
        const skipP = prog(ts - waktuLewati, 0, 320);
        if (layarRef.current) {
          const e = easeInOutCubic(skipP);
          layarRef.current.style.transform = `translateY(${(-104 * e).toFixed(2)}%)`;
          layarRef.current.style.borderRadius = `0 0 ${(40 * e).toFixed(1)}px ${(40 * e).toFixed(1)}px`;
        }
        if (skipP >= 1) {
          setSelesai(true);
          return;
        }
        rafId = requestAnimationFrame(jalan);
        return;
      }

      gambarFrame(t);
      if (t >= TOTAL_DURASI) {
        setSelesai(true);
        return;
      }
      rafId = requestAnimationFrame(jalan);
    };

    rafId = requestAnimationFrame(jalan);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (selesai) return null;

  return (
    <div
      ref={layarRef}
      className="splash-navo"
      role="presentation"
      aria-hidden="true"
      onClick={() => { lewatiRef.current = true; }}
    >
      <svg className="splash-navo-svg" viewBox="0 0 640 560" fill="none">
        <defs>
          <clipPath id="splash-navo-clip">
            <rect x="0" y="190" width="640" height="180" />
          </clipPath>
        </defs>

        <g opacity="0.28">
          <rect ref={wind1Ref} x="680" y="162" width="110" height="6" rx="3" fill="#FFFFFF" opacity="0" />
          <rect ref={wind2Ref} x="680" y="384" width="145" height="6" rx="3" fill="#FFFFFF" opacity="0" />
          <rect ref={wind3Ref} x="680" y="294" width="76" height="5" rx="2.5" fill="#FFFFFF" opacity="0" />
        </g>

        <circle ref={pulseRef} cx="474" cy="280" r="46" stroke="#FFFFFF" strokeWidth="5" opacity="0" fill="none" />

        <g clipPath="url(#splash-navo-clip)">
          <g ref={charNRef} opacity="0">
            <path
              d="M 114 328 L 114 234 L 135 234 L 135 247 C 142 237 153 231 166 231 C 185 231 197 244 197 266 L 197 328 L 176 328 L 176 270 C 176 257 168 250 157 250 C 144 250 135 258 135 271 L 135 328 Z"
              fill="#FFFFFF"
            />
          </g>
          <g ref={charARef} opacity="0">
            <circle cx="262" cy="280" r="48" fill="#FFFFFF" />
            <rect x="289" y="234" width="21" height="94" rx="2" fill="#FFFFFF" />
            <circle cx="262" cy="280" r="27" fill="#3A8DEB" />
          </g>
          <g ref={charVRef} opacity="0">
            <path d="M 322 234 L 345 234 L 367 299 L 389 234 L 412 234 L 378 328 L 356 328 Z" fill="#FFFFFF" />
          </g>
        </g>

        <g ref={mascotPosRef} transform="translate(-180 280) scale(1.52)">
          <g ref={mascotSqRef}>
            <rect ref={pill1Ref} x="-71" y="-28" width="20" height="10.4" rx="5.2" fill="#FFFFFF" opacity="0" />
            <rect ref={pill2Ref} x="-92" y="-5.2" width="23" height="10.4" rx="5.2" fill="#FFFFFF" opacity="0" />
            <rect ref={pill3Ref} x="-74" y="17.6" width="26" height="10.4" rx="5.2" fill="#FFFFFF" opacity="0" />
            <path ref={bodyRef} d={PATH_AWAL} fill="#FFFFFF" />
            <g ref={eyesWrapRef}>
              <rect ref={eyeLRef} x="18" y="-11" width="7.2" height="11.5" rx="3.6" fill="#3A8DEB" />
              <rect ref={eyeRRef} x="45.5" y="-11" width="7.2" height="11.5" rx="3.6" fill="#3A8DEB" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
