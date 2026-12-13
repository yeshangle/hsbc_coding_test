import Link from "next/link";

/** 布局级 404。 */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="text-5xl font-bold text-brand-500">404</p>
      <p className="mt-3 text-sm text-slate-500">您访问的页面不存在。</p>
      <Link href="/" className="btn-primary mt-6">
        返回估值器首页
      </Link>
    </div>
  );
}
