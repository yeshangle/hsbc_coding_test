import type { NextConfig } from "next";

/**
 * 把浏览器请求代理到 Java 后端（应用二），避免 CORS。
 * 可用环境变量 JAVA_API_URL 覆盖。
 */
const JAVA_API = process.env.JAVA_API_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  transpilePackages: ["@portal/shared"],
  async rewrites() {
    return [
      { source: "/backend/:path*", destination: `${JAVA_API}/:path*` },
    ];
  },
};

export default nextConfig;
