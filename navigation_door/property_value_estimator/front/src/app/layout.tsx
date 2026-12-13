import type { Metadata } from "next";
import "@portal/shared/styles/globals.css";
import { SiteNav } from "@portal/shared/nav";

export const metadata: Metadata = {
  title: "房产价值估算器",
  description: "由机器学习回归模型驱动的房产估值工具",
};

/**
 * 应用一统一布局：共享导航（active=estimator）+ 内容区。
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="flex min-h-screen flex-col">
          <SiteNav active="estimator" />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
          <footer className="border-t border-surface-border bg-surface py-4 text-center text-xs text-slate-400">
            房产智能门户 · 应用一：价值估算器（Python 后端）
          </footer>
        </div>
      </body>
    </html>
  );
}
