/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        border: '#E5E7EB',
        input: '#E5E7EB',
        ring: '#C8102E',
        background: '#FFFFFF',
        foreground: '#111827',
        bg: '#FFFFFF',
        surface: '#F8F9FB',
        ink: {
          DEFAULT: '#111827',
          secondary: '#4B5563',
        },
        primary: {
          DEFAULT: '#C8102E',
          hover: '#A30D25',
          foreground: '#FFFFFF',
          soft: '#FDECEF',
        },
        brand: {
          DEFAULT: '#C8102E',
          hover: '#A30D25',
          tint: '#FDECEF',
        },
        muted: {
          DEFAULT: '#F8F9FB',
          foreground: '#4B5563',
        },
        risk: {
          redflag: {
            DEFAULT: '#B91C1C',
            bg: '#FEF2F2',
            border: '#F87171',
          },
          high: {
            DEFAULT: '#DC2626',
            bg: '#FEF2F2',
            border: '#FECACA',
          },
          moderate: {
            DEFAULT: '#D97706',
            bg: '#FFFBEB',
            border: '#FCD34D',
          },
          low: {
            DEFAULT: '#15803D',
            bg: '#F0FDF4',
            border: '#BBF7D0',
          },
        },
      },
      borderRadius: {
        card: '12px',
        control: '8px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(17, 24, 39, 0.05), 0 1px 2px rgba(17, 24, 39, 0.03)',
      },
      maxWidth: {
        content: '1200px',
      },
      fontSize: {
        base: ['1rem', { lineHeight: '1.5' }],
      },
    },
  },
  plugins: [],
};
