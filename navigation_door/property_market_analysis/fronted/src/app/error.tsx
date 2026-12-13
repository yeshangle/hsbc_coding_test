"use client";

import { useEffect } from "react";
import { ErrorBox } from "@portal/shared/ui";

/** 布局级错误边界：捕获渲染期错误并提供恢复入口。 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("页面错误:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg">
      <ErrorBox
        message={error.message || "页面发生意外错误。"}
        onRetry={reset}
      />
    </div>
  );
}
