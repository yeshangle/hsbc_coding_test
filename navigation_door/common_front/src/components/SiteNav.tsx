"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * 门户统一导航：两个前端应用共用同一组件。
 * - 当前应用内部跳转使用 Next.js Link（App Router 客户端路由）；
 * - 跨应用跳转使用绝对地址（另一个 Next.js 实例），
 *   地址通过环境变量配置，本地默认 3000 / 3001。
 */

const ESTIMATOR_URL =
  process.env.NEXT_PUBLIC_ESTIMATOR_URL ?? "http://localhost:3000";
const ANALYSIS_URL =
  process.env.NEXT_PUBLIC_ANALYSIS_URL ?? "http://localhost:3001";

interface NavLink {
  href: string;
  label: string;
  exact: boolean;
  external?: boolean;
}

function linksFor(active: "estimator" | "analysis"): NavLink[] {
  if (active === "estimator") {
    return [
      { href: "/", label: "价值估算器", exact: true },
      { href: "/history", label: "历史记录", exact: false },
      { href: "/compare", label: "对比分析", exact: false },
      { href: `${ANALYSIS_URL}/`, label: "市场仪表盘 →", exact: true, external: true },
    ];
  }
  return [
    { href: "/", label: "市场仪表盘", exact: true },
    { href: "/what-if", label: "What-If 分析", exact: false },
    { href: "/data", label: "数据与导出", exact: false },
    { href: `${ESTIMATOR_URL}/`, label: "价值估算器 →", exact: true, external: true },
  ];
}

export function SiteNav({ active }: { active: "estimator" | "analysis" }) {
  const pathname = usePathname();
  const links = linksFor(active);
  const appName =
    active === "estimator" ? "房产价值估算器" : "房产市场分析";

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
        <Link href="/" className="mr-4 flex shrink-0 items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-white">
            P
          </span>
          <span className="hidden text-sm font-semibold text-slate-800 sm:inline">
            {appName}
          </span>
        </Link>
        <nav className="flex items-center gap-1">
          {links.map((item) => {
            const isActive =
              !item.external &&
              (item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href));
            const className = `shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
              isActive
                ? "bg-brand-50 font-medium text-brand-600"
                : item.external
                  ? "bg-accent-500/10 font-medium text-accent-600 hover:bg-accent-500/20"
                  : "text-slate-600 hover:bg-slate-100"
            }`;
            return item.external ? (
              <a key={item.href} href={item.href} className={className}>
                {item.label}
              </a>
            ) : (
              <Link key={item.href} href={item.href} className={className}>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
