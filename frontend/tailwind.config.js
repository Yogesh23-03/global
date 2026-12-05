/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: { extend: { fontFamily: { sans: ['Inter', 'Noto Sans', 'system-ui', 'sans-serif'] } } },
  plugins: [],
}
