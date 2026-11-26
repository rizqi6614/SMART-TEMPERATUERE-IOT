/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        industrial: {
          sidebar: '#0b1e36',
          sidebarActive: '#1c64f2',
          sidebarHover: '#162b48',
          bg: '#f1f5f9',
          card: '#ffffff',
          darkBg: '#0b1329',
          darkCard: '#131e3a',
          normal: '#10b981',
          warning: '#f59e0b',
          critical: '#ef4444',
          error: '#64748b'
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

