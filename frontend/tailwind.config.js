/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0B1726",
          900: "#0F1F33",
          800: "#1B304A",
          700: "#34475E",
          600: "#4F6278",
          500: "#6B7C90",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          canvas: "#F4F6F8",
          subtle: "#ECEFF3",
          line: "#D7DEE6",
        },
        accent: {
          DEFAULT: "#1D4E89",
          hover: "#163D6B",
          soft: "#EBF2F8",
        },
        severity: {
          moderate: "#C25E00",
          "moderate-bg": "#FFF3E6",
          "moderate-border": "#F2CFA5",
          high: "#B42318",
          "high-bg": "#FEF2F2",
          "high-border": "#F5C2C0",
        },
        status: {
          ok: "#166534",
          "ok-bg": "#EEF8F1",
          "ok-border": "#BFE2CA",
        },
      },
      fontFamily: {
        sans: [
          "\"IBM Plex Sans\"",
          "\"Segoe UI\"",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "\"IBM Plex Mono\"",
          "ui-monospace",
          "SFMono-Regular",
          "Consolas",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};
