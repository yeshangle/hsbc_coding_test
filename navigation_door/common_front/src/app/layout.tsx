import type { Metadata } from "next";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: "房产智能门户",
  description: "房产价值估算与市场分析统一门户入口",
};

/** 门户首页布局：共享设计系统 + 简洁页头页脚。 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="flex min-h-screen flex-col">
          <header className="border-b border-surface-border bg-surface/95 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-white">
                P
              </span>
              <span className="text-sm font-semibold text-slate-800">
                房产智能门户
              </span>
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
          <footer className="border-t border-surface-border bg-surface py-4 text-center text-xs text-slate-400">
            房产智能门户 · 估算器 (Python) + 市场分析 (Java)
          </footer>
        </div>
      </body>
    </html>
  );
}
