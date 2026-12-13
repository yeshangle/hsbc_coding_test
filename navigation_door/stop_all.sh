#!/usr/bin/env bash
# =============================================================================
# stop_all.sh — 停止 start_all.sh 启动的全部服务（按 logs/pids 中的 PID）
# =============================================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT/logs/pids"

if [ ! -d "$PID_DIR" ] || [ -z "$(ls -A "$PID_DIR" 2>/dev/null)" ]; then
  echo "没有找到运行中的服务（logs/pids 为空）。"
  exit 0
fi

for f in "$PID_DIR"/*.pid; do
  name="$(basename "$f" .pid)"
  pid="$(cat "$f")"
  echo "停止 $name (PID $pid) ..."
  taskkill //PID "$pid" //T //F >/dev/null 2>&1 || kill "$pid" 2>/dev/null
  rm -f "$f"
done

echo "全部服务已停止。"
