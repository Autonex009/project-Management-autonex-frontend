/* eslint-disable react/prop-types */
const RING =
  "M937 191C958 174 972 150 972 122C972 62 924 18 863.500 18C803 18 755 62 755 122C755 160 783 194 823 215H905C905 208 899 202 890 196L838 163C820 151 809 140 809 121C809 91 833 67 864 67C895 67 919 91 919 121C919 137 912 152 898 163Z";

// Autonex mark. `size` is the square's edge in pixels.
export default function Logo({ size = 40, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      role="img"
      aria-label="Autonex"
      className={`shrink-0 ${className}`}
    >
      <rect width="38" height="38" rx="14.3" fill="#001962" />
      <path
        transform="translate(19 8.66) scale(.1031 .1055) translate(-863.5 -18)"
        fill="#fff"
        d={RING}
      />
    </svg>
  );
}

// The name as drawn in the logo. Takes the text colour; set its size with a height class.
export function Wordmark({ className = "h-3" }) {
  return (
    <svg viewBox="45 18 1667 198" role="img" aria-label="Autonex" className={`block shrink-0 ${className}`}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d={`M45 62L92 23H261V215H206V161L122 215H45ZM97 89V171L206 103V70H122Z M299 23H352V140C352 160 361 171 378 171C405 171 436 148 460 125V23H515V215H460V179C425 200 395 215 362 215C322 215 299 190 299 155Z M553 23H606V55H677L701 104H606V143L644 169H734L755 215H622L553 167Z ${RING} M1004 23H1057V71L1166 146V23H1220V215H1141L1057 161V215H1004Z M1252 23H1387L1450 58V104L1387 73H1286V100L1252 136ZM1288 108H1421V122C1421 139 1412 146 1397 146C1375 146 1350 141 1330 141C1316 141 1310 147 1310 160V169H1474V215H1252V152Z M1492 23H1548V55L1601 90L1658 55V23H1711V78L1648 122L1711 163V215L1601 148L1494 215V163L1554 122L1492 78Z`}
      />
    </svg>
  );
}
