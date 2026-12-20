/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        bg: {
          DEFAULT: 'var(--color-bg)',
          subtle: 'var(--color-bg-subtle)',
        },
        surface: {
          DEFAULT: 'var(--color-surface)',
          hover: 'var(--color-surface-hover)',
          muted: 'var(--color-surface-muted)',
        },
        primary: {
          DEFAULT: '#7C8CF8',
          hover: '#6A7AE8',
          soft: 'var(--color-primary-soft)',
          text: 'var(--color-primary-text)',
        },
        secondary: {
          DEFAULT: '#A78BFA',
          soft: 'var(--color-secondary-soft)',
        },
        success: {
          DEFAULT: '#86CFA7',
          soft: 'var(--color-success-soft)',
          text: 'var(--color-success-text)',
        },
        warning: {
          DEFAULT: '#F5C77E',
          soft: 'var(--color-warning-soft)',
          text: 'var(--color-warning-text)',
        },
        danger: {
          DEFAULT: '#F29A9A',
          soft: 'var(--color-danger-soft)',
          text: 'var(--color-danger-text)',
        },
        ink: {
          DEFAULT: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          tertiary: 'var(--color-text-tertiary)',
        },
        line: {
          DEFAULT: 'var(--color-border)',
          strong: 'var(--color-border-strong)',
        },
      },
      borderRadius: {
        card: '1rem',
        control: '0.75rem',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        soft: 'var(--shadow-soft)',
        float: 'var(--shadow-float)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
