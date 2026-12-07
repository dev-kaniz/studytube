import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#0A0A0F",
        surface: "#12121A",
        violet: "#7C3AED",
        cyan: "#06B6D4",
        amber: "#F59E0B",
        ink: "#0A0A0F",
        panel: "#12121A"
      },
      fontFamily: {
        sans: ["Noto Sans Bengali", "Noto Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      },
      boxShadow: {
        glow: "0 0 30px rgba(124, 58, 237, 0.2)"
      },
      backdropBlur: { glass: "24px" }
    }
  },
  plugins: []
};

export default config;