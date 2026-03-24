/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        databricks: {
          red: '#FF3621',
          dark: '#1C2333',
        }
      }
    },
  },
  plugins: [],
}
