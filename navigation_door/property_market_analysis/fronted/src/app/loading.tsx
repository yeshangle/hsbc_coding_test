import { Spinner } from "@portal/shared/ui";

/** 布局级加载状态：路由切换时自动展示。 */
export default function Loading() {
  return <Spinner text="页面加载中…" />;
}
