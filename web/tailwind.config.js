/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          deep: '#123B5D',
          mid: '#1E6F8C',
          teal: '#2FA6A0',
          amber: '#E9A23B',
        },
        surface: {
          page: '#F5F8FA',
          card: '#FFFFFF',
          soft: '#EAF2F5',
        },
        ink: {
          main: '#16232E',
          sub: '#5A6B78',
        },
        state: {
          ok: '#1F8A70',
          error: '#C0483C',
          warn: '#D98A24',
        },
        line: '#D6E3E9',
      },
      fontFamily: {
        sans: ['PingFang SC', 'Microsoft YaHei', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        panel: '12px',
      },
      boxShadow: {
        panel: '0 8px 32px rgba(18, 59, 93, 0.08)',
        float: '0 16px 48px rgba(18, 59, 93, 0.16)',
      },
      backgroundImage: {
        'topbar-gradient': 'linear-gradient(90deg, #1E6F8C 0%, #2FA6A0 100%)',
        'page-gradient': 'linear-gradient(180deg, #F5F8FA 0%, #EAF2F5 100%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 240ms ease-out both',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
