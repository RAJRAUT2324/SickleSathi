/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#1D4ED8',
          hover: '#1E40AF',
          light: '#EFF6FF',
        },
        risk: {
          high: '#B91C1C',
          highBg: '#FEF2F2',
          highBorder: '#FECACA',
          mod: '#B45309',
          modBg: '#FFFBEB',
          modBorder: '#FDE68A',
          low: '#15803D',
          lowBg: '#F0FDF4',
          lowBorder: '#BBF7D0',
        },
      },
    },
  },
  plugins: [],
};
