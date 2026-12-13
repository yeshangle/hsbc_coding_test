import type { Config } from "tailwindcss";
import preset from "../../common_front/tailwind.preset";

/** 引入共享设计系统预设；content 同时扫描共享包源码。 */
const config: Config = {
  presets: [preset],
  content: [
    "./src/**/*.{ts,tsx}",
    "../../common_front/src/**/*.{ts,tsx}",
  ],
};

export default config;
