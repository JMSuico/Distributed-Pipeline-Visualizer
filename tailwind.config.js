/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkbg: "#0B0F19",
        cardbg: "#131C2E",
        nodeborder: "#1E293B",
        accentblue: "#3B82F6",
        lightgreen: "#4ADE80",
        alertred: "#EF4444"
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'flow-dash': 'flowDash 1.2s linear infinite',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { opacity: '1', filter: 'drop-shadow(0 0 12px rgba(74, 222, 128, 0.7))' },
          '50%': { opacity: '0.7', filter: 'drop-shadow(0 0 4px rgba(74, 222, 128, 0.3))' },
        },
        flowDash: {
          to: { strokeDashoffset: '-24' },
        }
      }
    },
  },
  plugins: [],
}
