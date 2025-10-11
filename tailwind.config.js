/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        finance: {
          primary: '#1E40AF',
          secondary: '#3B82F6',
          accent: '#10B981',
          success: '#059669',
          warning: '#F59E0B',
          danger: '#EF4444',
          light: '#F8FAFC',
          dark: '#0F172A',
          muted: '#64748B',
        }
      },
    },
  },
  plugins: [],
}

