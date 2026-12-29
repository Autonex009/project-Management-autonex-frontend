/** @type {import('tailwindcss').Config} */

// ─────────────────────────────────────────────────────────────────────────────
// Autonex theme, taken from the "Autonex admin dashboard redesign" boards.
//
// The stock Tailwind palettes are remapped to the design's own colours, so an
// ordinary class such as `text-slate-500` or `bg-emerald-50` already renders in
// theme. A few steps mean different things as text, border or fill (slate-200 is
// the card outline but also a chart track), so those are split per property below.
//
//   slate / gray / stone / zinc / neutral -> ink and surface neutrals
//   indigo                                -> brand, primary actions, active state
//   emerald / green / teal                -> success, approved, active
//   amber / yellow / orange               -> pending, warning, idle
//   rose / red                            -> danger, rejected, late
//   blue / sky                            -> information, second series
//   violet / purple                       -> work from home, third series
// ─────────────────────────────────────────────────────────────────────────────

const neutral = {
  50: '#F7F8FB',
  100: '#EEF0F6',
  200: '#E0E4EF',
  300: '#CDD3E2',
  400: '#7C84A3',
  500: '#5D6583',
  600: '#414863',
  700: '#2F3654',
  800: '#1B2156',
  900: '#0D1230',
  950: '#0A0E26',
};

const neutralText = {
  50: '#F7F8FB',
  100: '#EEF0F6',
  200: '#CDD3E2',
  300: '#A9B0C6',
  400: '#5D6583',
  500: '#414863',
  600: '#414863',
  700: '#2F3654',
  800: '#0D1230',
  900: '#0D1230',
  950: '#0D1230',
};

const neutralBorder = {
  50: '#E9ECF4',
  100: '#D5DAE7',
  200: '#C6CCDD',
  300: '#C6CCDD',
  400: '#A9B0C6',
  500: '#7C84A3',
  600: '#414863',
  700: '#2F3654',
  800: '#1B2156',
  900: '#0D1230',
  950: '#0A0E26',
};

const indigo = {
  50: '#EBEDFD',
  100: '#E2E6FD',
  200: '#B9C1F7',
  300: '#9FAAF8',
  400: '#8592F5',
  500: '#3442D9',
  600: '#3442D9',
  700: '#2733C2',
  800: '#232C94',
  900: '#1B2156',
  950: '#121741',
};

const green = {
  50: '#E6F5EF',
  100: '#DFF4EB',
  200: '#8FCDB6',
  300: '#8FCDB6',
  400: '#12A07F',
  500: '#0B7D62',
  600: '#0B7D62',
  700: '#08664F',
  800: '#075A44',
  900: '#0A3C2F',
  950: '#062A21',
};

const amber = {
  50: '#FFF3DB',
  100: '#FFEFCF',
  200: '#EBC06A',
  300: '#EBC06A',
  400: '#F2A51F',
  500: '#F2A51F',
  600: '#C46A00',
  700: '#8F5200',
  800: '#6B4100',
  900: '#4F3000',
  950: '#3A2300',
};

const amberText = {
  ...amber,
  400: '#C46A00',
  500: '#B26A00',
  600: '#8F5200',
  700: '#6B4100',
};

const red = {
  50: '#FCE8EB',
  100: '#FADDE2',
  200: '#EDA9B4',
  300: '#EDA9B4',
  400: '#E0566C',
  500: '#D12F49',
  600: '#D12F49',
  700: '#B01732',
  800: '#A3142D',
  900: '#6E0D1E',
  950: '#480814',
};

const redText = { ...red, 400: '#D12F49', 600: '#B01732', 700: '#A3142D' };

const blue = {
  50: '#E4F0FD',
  100: '#D6E8FB',
  200: '#A3C8F0',
  300: '#A3C8F0',
  400: '#4F93D6',
  500: '#1F6FC0',
  600: '#1F6FC0',
  700: '#1558A8',
  800: '#114784',
  900: '#0D3563',
  950: '#092545',
};

const violet = {
  50: '#F1EBFE',
  100: '#E9DFFD',
  200: '#CDB9F5',
  300: '#CDB9F5',
  400: '#9A7BEA',
  500: '#6D45DB',
  600: '#6D45DB',
  700: '#5230B0',
  800: '#40258C',
  900: '#2E1A66',
  950: '#1F1147',
};

const spread = (names, scale) =>
  Object.fromEntries(names.map((name) => [name, scale]));

const NEUTRALS = ['slate', 'gray', 'stone', 'zinc', 'neutral'];
const AMBERS = ['amber', 'yellow', 'orange'];
const REDS = ['red', 'rose', 'pink'];

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
      },
      fontSize: {
        // xs to 3xl keep Tailwind's own sizes. The boards are drawn at 125% screen
        // scaling, so a size read off a board is multiplied by 0.8 here.
        kpi: ['30px', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      colors: {
        ...spread(NEUTRALS, neutral),
        ...spread(['indigo'], indigo),
        ...spread(['emerald', 'green', 'teal', 'lime'], green),
        ...spread(AMBERS, amber),
        ...spread(REDS, red),
        ...spread(['blue', 'sky'], blue),
        ...spread(['violet', 'purple', 'fuchsia'], violet),

        // Named tokens. Prefer these in new code.
        ink: { DEFAULT: '#0D1230', soft: '#2F3654' },
        muted: '#414863',
        faint: '#5D6583',
        line: { DEFAULT: '#C6CCDD', soft: '#D5DAE7', faint: '#E0E4EF' },
        canvas: '#F1F2F6',
        page: '#FBFBFD',
        surface: { DEFAULT: '#F7F8FB', head: '#EEF0F6', sunken: '#F4F5F9', track: '#E9ECF4' },
        navy: '#1B2156',
        brand: {
          DEFAULT: '#3442D9',
          dark: '#2733C2',
          soft: '#EBEDFD',
          line: '#B9C1F7',
          admin: '#3442D9',
          adminDark: '#0D1230',
          employee: '#3442D9',
          employeeBg: '#EBEDFD',
        },
      },
      textColor: {
        ...spread(NEUTRALS, neutralText),
        ...spread(AMBERS, amberText),
        ...spread(REDS, redText),
      },
      placeholderColor: spread(NEUTRALS, neutralText),
      borderColor: {
        ...spread(NEUTRALS, neutralBorder),
        DEFAULT: '#C6CCDD',
      },
      divideColor: spread(NEUTRALS, neutralBorder),
      ringColor: spread(NEUTRALS, neutralBorder),
      borderRadius: {
        md: '6px',
        lg: '8px',
        xl: '10px',
        '2xl': '13px',
        '3xl': '16px',
      },
      // Cards in the design are outlined, not raised. Only things that float
      // (menus, pop-ups, dialogs) and hovered cards cast a shadow.
      boxShadow: {
        '2xs': '0 0 #0000',
        xs: '0 0 #0000',
        sm: '0 0 #0000',
        DEFAULT: '0 0 #0000',
        md: '0 1px 3px rgba(13,18,48,.12)',
        lg: '0 14px 36px rgba(13,18,48,.2)',
        xl: '0 14px 36px rgba(13,18,48,.2)',
        '2xl': '0 24px 60px rgba(13,18,48,.35)',
        lift: '0 10px 24px rgba(13,18,48,.12)',
        pop: '0 14px 36px rgba(13,18,48,.2)',
        dialog: '0 24px 60px rgba(13,18,48,.35)',
        drawer: '-18px 0 50px rgba(13,18,48,.3)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'translateY(18px) scale(0.96)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        'drawer-in': {
          '0%': { opacity: '0', transform: 'translateX(26px)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        'grow-x': {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'none' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.15s ease-out',
        'scale-in': 'scale-in 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.1)',
        'drawer-in': 'drawer-in 0.25s ease-out',
        rise: 'rise 0.45s cubic-bezier(0.22, 0.61, 0.36, 1) backwards',
        'grow-x': 'grow-x 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) backwards',
        shimmer: 'shimmer 2s infinite',
      },
    },
  },
  plugins: [],
};
