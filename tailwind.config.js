/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#0B0F19",
        canvasBg: "#090D16",
        topbar: "#F4F7FB",
        panel: "#0D1424",
        card: "#111827",
        terminal: "#090D16",
        elevated: "#131C2E",
        borderMuted: "#1E293B",
        passing: "#6366F1",
        processing: "#22C55E",
        fault: "#EF4444",
        idle: "#475569",
        bentoLime: "#E8FF1F",
        bentoDark: "#000000",
        bentoSurface: "#080808",
        bentoCard: "#0d0d0e",
        // legacy compatibility tokens
        darkbg: "#0B0F19",
        cardbg: "#131C2E",
        nodeborder: "#1E293B",
        accentblue: "#3B82F6",
        lightgreen: "#4ADE80",
        alertred: "#EF4444",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
        display: ["Space Grotesk", "sans-serif"],
        geist: ["Geist", "sans-serif"],
        geistmono: ["Geist Mono", "monospace"],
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
