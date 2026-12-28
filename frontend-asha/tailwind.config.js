/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        bg: '#FFFFFF',
        surface: '#F8F9FB',
        border: '#E5E7EB',
        ink: {
          DEFAULT: '#111827',
          secondary: '#4B5563',
        },
        brand: {
          DEFAULT: '#C8102E',
          hover: '#A30D25',
          tint: '#FDECEF',
        },
        risk: {
          redflag: '#B91C1C',
          redflagBg: '#FEF2F2',
          high: '#DC2626',
          highBg: '#FEF2F2',
          moderate: '#D97706',
          moderateBg: '#FFFBEB',
          low: '#15803D',
          lowBg: '#F0FDF4',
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
    },
  },
  plugins: [],
};
