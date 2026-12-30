// Pictures of the welcome banner, drawn exactly as on its board.

// x, y, width, colour, window columns, window width, window rows
const BUILDINGS = [
  [250, 128, 58, "#DCE1FB", [260.5, 274.5, 288.5], 9, 4],
  [322, 92, 74, "#D3DAFA", [332.6, 347.1, 361.6, 376.1], 9.3, 6],
  [410, 140, 52, "#DCE1FB", [420.2, 432.2, 444.2], 7.7, 3],
  [476, 62, 82, "#CCD4F9", [487, 503.5, 520, 536.5], 10.6, 7],
  [572, 108, 60, "#D8DEFB", [582.6, 597.3, 612], 9.4, 5],
  [646, 44, 66, "#CCD4F9", [657, 673.7, 690.3], 10.7, 8],
  [884, 72, 72, "#CCD4F9", [894.5, 908.5, 922.5, 936.5], 9, 7],
  [962, 112, 50, "#D8DEFB", [973.1, 990.1], 10.9, 5],
];

/** City skyline that fades out towards the text. */
export const Skyline = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 980 212"
    preserveAspectRatio="xMaxYMax slice"
    className="pointer-events-none absolute bottom-0 right-0 h-[170px] w-[400px] max-w-full opacity-40 min-[992px]:opacity-100 [mask-image:linear-gradient(270deg,#000_52%,transparent_96%)] min-[1312px]:w-[784px]"
  >
    <circle cx="800" cy="112" r="88" fill="#fff" fillOpacity=".6" />
    <circle cx="800" cy="112" r="62" fill="#fff" fillOpacity=".65" />
    {BUILDINGS.map(([x, y, width, fill, columns, pane, rows]) => (
      <g key={x}>
        <rect x={x} y={y} width={width} height={230 - y} rx="6" fill={fill} />
        {columns.flatMap((left) =>
          Array.from({ length: rows }, (_, row) => (
            <rect key={`${left}-${row}`} x={left} y={y + 13 + row * 19} width={pane} height="9" rx="2" fill="#fff" fillOpacity=".55" />
          ))
        )}
      </g>
    ))}
    <path transform="translate(392 40) scale(1)" d="M8 24a12 12 0 0 1 2-24 17 17 0 0 1 32-3A14 14 0 0 1 60 24Z" fill="#fff" fillOpacity=".85" />
    <path transform="translate(586 24) scale(0.8)" d="M8 24a12 12 0 0 1 2-24 17 17 0 0 1 32-3A14 14 0 0 1 60 24Z" fill="#fff" fillOpacity=".85" />
    <path transform="translate(900 26) scale(0.9)" d="M8 24a12 12 0 0 1 2-24 17 17 0 0 1 32-3A14 14 0 0 1 60 24Z" fill="#fff" fillOpacity=".85" />
    <path d="M150 212C260 168 390 196 500 186S720 168 830 184S950 190 990 176V212Z" fill="#BAC5F6" />
    <g transform="translate(438 190) scale(0.9)">
      <path d="M0 0V-26" stroke="#8C97D8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="0" cy="-36" r="17" fill="#9DAAF0" />
    </g>
    <g transform="translate(604 186) scale(1.05)">
      <path d="M0 0V-26" stroke="#8C97D8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="0" cy="-36" r="17" fill="#8F9DEE" />
    </g>
    <g transform="translate(700 181) scale(0.8)">
      <path d="M0 0V-26" stroke="#8C97D8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="0" cy="-36" r="17" fill="#A9B4F3" />
    </g>
    <g transform="translate(940 188) scale(1)">
      <path d="M0 0V-26" stroke="#8C97D8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="0" cy="-36" r="17" fill="#8F9DEE" />
    </g>
    <path d="M250 212C380 190 520 206 640 200S860 192 990 202V212Z" fill="#9AA8F0" />
  </svg>
);

export const WavingPerson = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 220 212"
    className="pointer-events-none absolute bottom-0 right-[59px] hidden h-[170px] w-[176px] overflow-visible min-[992px]:block"
  >
    <defs>
      <linearGradient id="hpA" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#4759F0" />
        <stop offset="1" stopColor="#2733C2" />
      </linearGradient>
    </defs>
    <path d="M80 60C76 14 142 14 138 60C139 88 146 100 148 122H70C72 100 79 88 80 60Z" fill="#3A2140" />
    <path d="M76 212V186H142V212Z" fill="#22305E" />
    <path d="M70 192V126C70 108 88 101 109 101S148 108 148 126V192a8 8 0 0 1-8 8H78a8 8 0 0 1-8-8Z" fill="url(#hpA)" />
    <path d="M95 102L109 134L123 102Q109 96 95 102Z" fill="#fff" />
    <path d="M100 84H118V104Q109 113 100 104Z" fill="#DFA278" />
    <path d="M97 103L109 150L121 103" fill="none" stroke="#FFC24B" strokeWidth="3" />
    <rect x="100" y="148" width="18" height="22" rx="4" fill="#fff" />
    <circle cx="109" cy="156" r="3.5" fill="#A9B4F3" />
    <path d="M104 164h10" stroke="#A9B4F3" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="109" cy="64" r="22" fill="#F3BE95" />
    <path d="M86 68C84 32 134 32 132 68C125 62 117 55 113 47C107 57 97 63 86 68Z" fill="#3A2140" />
    <path d="M101 72Q109 80 117 72" fill="none" stroke="#8A4B2C" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M139 122L168 116L174 78" fill="none" stroke="#5D6DF3" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <g className="hero-wave">
      <path d="M174 74V64" stroke="#F3BE95" strokeWidth="10" strokeLinecap="round" />
      <circle cx="175" cy="56" r="9" fill="#F3BE95" />
      <path d="M169 52l-4-9M173 49l-1-11M178 49l3-10M182 54l7-7" stroke="#F3BE95" strokeWidth="4.6" strokeLinecap="round" />
    </g>
    <path d="M192 34q7 6 8 15M203 26q9 9 11 21" fill="none" stroke="#6E7BF0" strokeWidth="3.5" strokeLinecap="round" />
    <rect x="52" y="138" width="62" height="44" rx="6" fill="#0D1230" transform="rotate(-9 83 160)" />
    <circle cx="82" cy="160" r="4.5" fill="#fff" />
    <path d="M78 124L56 158L84 178" fill="none" stroke="#5D6DF3" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="91" cy="181" r="8" fill="#F3BE95" />
  </svg>
);
