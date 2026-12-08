/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gov: {
          navy: {
            DEFAULT: '#0F294A',
            50: '#F0F5FA',
            100: '#E1EBF5',
            600: '#1D4573',
            700: '#15365C',
            800: '#0F294A',
            900: '#0A1C33',
          },
          teal: {
            DEFAULT: '#0D9488',
            50: '#F0FDFA',
            100: '#CCFBF1',
            500: '#14B8A6',
            600: '#0D9488',
            700: '#0F766E',
          },
          gold: {
            DEFAULT: '#D97706',
            50: '#FFFBEB',
            500: '#F59E0B',
            600: '#D97706',
          },
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}
