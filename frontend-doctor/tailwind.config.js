/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans Devanagari', 'sans-serif'],
      },
      colors: {
        border: '#E2E8F0',
        input: '#CBD5E1',
        ring: '#1D4ED8',
        background: '#FFFFFF',
        foreground: '#0F172A',
        primary: {
          DEFAULT: '#1D4ED8',
          hover: '#1E40AF',
          foreground: '#FFFFFF',
          soft: '#EFF6FF',
        },
        muted: {
          DEFAULT: '#F8FAFC',
          foreground: '#475569',
        },
        risk: {
          redflag: {
            DEFAULT: '#991B1B',
            bg: '#FEF2F2',
            border: '#FCA5A5',
          },
          high: {
            DEFAULT: '#B91C1C',
            bg: '#FEF2F2',
            border: '#FECACA',
          },
          moderate: {
            DEFAULT: '#92400E',
            bg: '#FFFBEB',
            border: '#FDE68A',
          },
          low: {
            DEFAULT: '#166534',
            bg: '#F0FDF4',
            border: '#BBF7D0',
          },
        },
      },
      fontSize: {
        base: ['1rem', { lineHeight: '1.5' }],
      },
    },
  },
  plugins: [],
};
