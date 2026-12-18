import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        graphite: Object.fromEntries(
          [950, 900, 800, 700, 600, 500, 400, 300, 200, 100].map((n) => [n, `rgb(var(--gr-${n}) / <alpha-value>)`])
        ),
        blueprint: Object.fromEntries(
          [500, 400, 300].map((n) => [n, `rgb(var(--au-${n}) / <alpha-value>)`])
        ),
        signal: {
          critical: "#E5484D", high: "#F5A623", medium: "#E9C46A",
          low: "#6B7480", info: "#3D7EFF", ok: "#2FB380",
        },
      },
      fontFamily: {
        display: ["var(--font-livella)", "Georgia", "serif"],
        body: ["var(--font-livella)", "Georgia", "serif"],
        mono: ["var(--font-livella)", "Georgia", "serif"],
      },
      borderRadius: { sm: "8px", md: "12px", lg: "18px" },
    },
  },
  plugins: [],
};
export default config;
