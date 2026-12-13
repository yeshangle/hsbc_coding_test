import type { Metadata } from "next";
import "@portal/shared/styles/globals.css";
import { SiteNav } from "@portal/shared/nav";

export const metadata: Metadata = {
  title: "房产市场分析",
  description: "交互式房产市场仪表盘与 What-If 情景分析",
};

/**
 * 应用二统一布局：共享导航（active=analysis）+ 内容区。
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="flex min-h-screen flex-col">
          <SiteNav active="analysis" />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
          <footer className="border-t border-surface-border bg-surface py-4 text-center text-xs text-slate-400">
            房产智能门户 · 应用二：市场分析（Java 后端）
          </footer>
        </div>
      </body>
    </html>
  );
}
