/**
 * Tailwind 共享预设：门户内两个前端应用共用同一套设计系统
 * （色板、圆角、阴影、排版尺度）。各应用的 tailwind.config 引入本预设，
 * 并各自声明 content 扫描路径。
 */
import type { Config } from "tailwindcss";

const preset: Partial<Config> = {
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#dce7fd",
          500: "#3b5bdb",
          600: "#2f4ac4",
          700: "#273ea6",
        },
        accent: {
          500: "#0ca678",
          600: "#099268",
        },
        surface: {
          DEFAULT: "#ffffff",
          muted: "#f6f7f9",
          border: "#e5e7eb",
        },
      },
      borderRadius: {
        card: "0.75rem",
      },
      boxShadow: {
        card: "0 1px 3px rgb(15 23 42 / 0.08), 0 1px 2px rgb(15 23 42 / 0.04)",
      },
      fontFamily: {
        sans: [
          "-apple-system", "BlinkMacSystemFont", "Segoe UI", "PingFang SC",
          "Hiragino Sans GB", "Microsoft YaHei", "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default preset;
