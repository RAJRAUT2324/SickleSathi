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
        border: 'var(--ss-border)',
        input: 'var(--ss-border)',
        ring: 'var(--ss-brand)',
        background: 'var(--ss-bg)',
        foreground: 'var(--ss-text)',
        bg: 'var(--ss-bg)',
        surface: 'var(--ss-surface)',
        ink: {
          DEFAULT: 'var(--ss-text)',
          secondary: 'var(--ss-text-secondary)',
        },
        primary: {
          DEFAULT: 'var(--ss-brand)',
          hover: 'var(--ss-brand-hover)',
          foreground: '#FFFFFF',
          soft: 'var(--ss-brand-tint)',
        },
        brand: {
          DEFAULT: 'var(--ss-brand)',
          hover: 'var(--ss-brand-hover)',
          tint: 'var(--ss-brand-tint)',
        },
        muted: {
          DEFAULT: 'var(--ss-surface)',
          foreground: 'var(--ss-text-secondary)',
        },
        risk: {
          redflag: {
            DEFAULT: 'var(--ss-risk-redflag)',
            bg: 'var(--ss-risk-redflag-bg)',
            border: 'var(--ss-risk-redflag-border)',
          },
          high: {
            DEFAULT: 'var(--ss-risk-high)',
            bg: 'var(--ss-risk-high-bg)',
            border: 'var(--ss-risk-high-border)',
          },
          moderate: {
            DEFAULT: 'var(--ss-risk-moderate)',
            bg: 'var(--ss-risk-moderate-bg)',
            border: 'var(--ss-risk-moderate-border)',
          },
          low: {
            DEFAULT: 'var(--ss-risk-low)',
            bg: 'var(--ss-risk-low-bg)',
            border: 'var(--ss-risk-low-border)',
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
