import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: { ink: "#080b14", panel: "#111827", violet: "#8b5cf6", cyan: "#22d3ee" },
    boxShadow: { glow: "0 0 40px rgba(139,92,246,.18)" }
  }},
  plugins: []
};
export default config;