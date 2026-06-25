/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#050d1a',
          900: '#0a1628',
          800: '#0f2040',
          700: '#162a52',
          600: '#1e3a6e',
        },
        surface: {
          DEFAULT: '#0f1e35',
          2: '#162840',
          3: '#1e3450',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease both',
        'slide-in': 'slideIn 0.3s ease both',
        'gradient': 'gradient-shift 4s ease infinite',
        'shimmer': 'shimmer 1.5s infinite',
      },
    },
  },
  plugins: [],
}
