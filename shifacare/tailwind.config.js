/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pine: { 50: '#eef6f3', 100: '#d6eae3', 200: '#aed4c8', 300: '#7fb8a8', 500: '#2f8070', 600: '#1f6a5c', 700: '#175548', 800: '#10423a', 900: '#0b2f29' },
        saffron: { 100: '#fdf0d3', 400: '#efb445', 600: '#b97a0c', 800: '#6e4607' },
        ink: '#14201d',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
