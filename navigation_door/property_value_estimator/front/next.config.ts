import type { NextConfig } from "next";

/**
 * 把浏览器请求代理到 Python 后端（应用一），避免 CORS。
 * 可用环境变量 PYTHON_API_URL 覆盖。
 */
const PYTHON_API = process.env.PYTHON_API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  transpilePackages: ["@portal/shared"],
  async rewrites() {
    return [
      { source: "/backend/:path*", destination: `${PYTHON_API}/:path*` },
    ];
  },
};

export default nextConfig;
