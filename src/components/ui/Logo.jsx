/* eslint-disable react/prop-types */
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
      <rect width="38" height="38" rx="9" fill="#1B2156" />
      <path
        d="M24.5 25.5A8.5 8.5 0 1 0 19 27.5h4.5L18.8 24"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
      />
    </svg>
  );
}
