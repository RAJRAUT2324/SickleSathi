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
        bg: 'var(--ss-bg)',
        surface: 'var(--ss-surface)',
        border: 'var(--ss-border)',
        ink: {
          DEFAULT: 'var(--ss-text)',
          secondary: 'var(--ss-text-secondary)',
        },
        brand: {
          DEFAULT: 'var(--ss-brand)',
          hover: 'var(--ss-brand-hover)',
          tint: 'var(--ss-brand-tint)',
        },
        risk: {
          redflag: 'var(--ss-risk-redflag)',
          redflagBg: 'var(--ss-risk-redflag-bg)',
          high: 'var(--ss-risk-high)',
          highBg: 'var(--ss-risk-high-bg)',
          moderate: 'var(--ss-risk-moderate)',
          moderateBg: 'var(--ss-risk-moderate-bg)',
          low: 'var(--ss-risk-low)',
          lowBg: 'var(--ss-risk-low-bg)',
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
