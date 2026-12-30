/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F9F8',
        surface: '#FFFFFF',
        subtle: '#F1F5F9',
        border: '#E2E8F0',
        ink: {
          DEFAULT: '#1E293B',
          secondary: '#475569',
          muted: '#64748B',
        },
        tealtrust: {
          DEFAULT: '#0F766E',
          hover: '#0D5E58',
          tint: '#F0FDFA',
          soft: '#CCFBF1',
          border: '#99F6E4',
        },
        safety: {
          DEFAULT: '#B91C1C',
          hover: '#991B1B',
          tint: '#FEF2F2',
          border: '#FECACA',
        },
        amberwarm: {
          DEFAULT: '#B45309',
          tint: '#FFFBEB',
          border: '#FDE68A',
        },
      },
      borderRadius: {
        card: '14px',
        control: '8px',
      },
      boxShadow: {
        calm: '0 2px 12px rgba(15, 23, 42, 0.04)',
        calmHover: '0 8px 24px rgba(15, 118, 110, 0.08)',
      },
      maxWidth: {
        content: '1120px',
      },
    },
  },
  plugins: [],
};
