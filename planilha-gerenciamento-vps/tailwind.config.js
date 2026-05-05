/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#FFF9E6',
          100: '#FFF1C2',
          200: '#F2E08A',
          300: '#E8CC5E',
          400: '#D4AF37',
          500: '#B5892A',
          600: '#8C6A1E',
          700: '#6B5628',
          800: '#4A3B1B',
          900: '#2A2210',
        },
        dark: {
          50: '#2a2735',
          100: '#1e1b28',
          200: '#17141f',
          300: '#110f18',
          400: '#0d0b14',
          500: '#0a0910',
          600: '#08070c',
          700: '#06050a',
          800: '#040308',
          900: '#020206',
        }
      },
      fontFamily: {
        sans: ['Manrope', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
