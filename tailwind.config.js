/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        linen: '#F9F7F2',
        sand: '#E8E3D9',
        sage: {
          DEFAULT: '#7FA68A',
          dark: '#678D72',
          soft: '#EAF2EC',
        },
        sky: {
          pastel: '#A8CCE8',
          soft: '#EAF3FA',
        },
        apricot: {
          DEFAULT: '#F3C19D',
          soft: '#FDF1E8',
        },
        butter: {
          DEFAULT: '#F5DF98',
          soft: '#FDF9E7',
        },
        mint: {
          DEFAULT: '#BFE3C6',
          soft: '#ECF8EE',
        },
        slatebg: {
          DEFAULT: '#15181B',
          card: '#1D2126',
          border: '#2B3139',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
