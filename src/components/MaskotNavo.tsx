// Maskot Navo (bentuk sama dengan logo) di atas rel, untuk banner Beranda.
// `tidur`: mata terpejam, tanpa garis laju, dan "z" saat tidak ada kereta beroperasi.
const BADAN = "M 368 308 L 648 308 A 204 204 0 0 1 648 716 L 368 716 A 38 38 0 0 1 368 640 L 385 640 A 42 42 0 0 0 385 556 L 316 556 A 44 44 0 0 1 316 468 L 385 468 A 42 42 0 0 0 385 384 L 368 384 A 38 38 0 0 1 368 308 Z";
const BIRU = "#3A8DEB";

export default function MaskotNavo({ tidur = false, className }: { tidur?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="100 230 840 560" aria-hidden="true">
      {/* rel */}
      <g fill="#fff" opacity=".45">
        <rect x="120" y="752" width="800" height="14" rx="7" />
        {[170, 290, 410, 530, 650, 770, 890].map((x) => <rect key={x} x={x - 10} y="766" width="20" height="18" rx="4" />)}
      </g>

      <g className={tidur ? undefined : "maskot-laju"} transform="translate(19.5 0)">
        <path d={BADAN} fill="#fff" />
        {!tidur && (
          <g fill="#fff">
            <rect x="219" y="392" width="84" height="44" rx="22" />
            <rect x="133" y="490" width="98" height="44" rx="22" />
            <rect x="209" y="588" width="111" height="44" rx="22" />
          </g>
        )}
        {tidur ? (
          <g stroke={BIRU} strokeWidth="12" strokeLinecap="round" fill="none">
            <path d="M 624 500 q 18 16 36 0" />
            <path d="M 741 500 q 18 16 36 0" />
          </g>
        ) : (
          <g fill={BIRU}>
            <rect x="627" y="472" width="30" height="48" rx="15" />
            <rect x="744" y="472" width="30" height="48" rx="15" />
          </g>
        )}
      </g>

      {tidur && (
        <g fill="#fff" fontFamily="inherit" fontWeight="800">
          <text x="790" y="330" fontSize="96">z</text>
          <text x="860" y="262" fontSize="68" opacity=".7">z</text>
        </g>
      )}
    </svg>
  );
}
