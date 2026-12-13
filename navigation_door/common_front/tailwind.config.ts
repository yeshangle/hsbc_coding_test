import type { Config } from "tailwindcss";
import preset from "./tailwind.preset";

/** 门户首页应用：使用本包自带的设计系统预设。 */
const config: Config = {
  presets: [preset],
  content: ["./src/**/*.{ts,tsx}"],
};

export default config;
