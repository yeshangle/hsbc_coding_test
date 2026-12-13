#!/usr/bin/env bash
# =============================================================================
# start_all.sh — 一键启动房产智能门户的全部服务
#
#   1. Python 估算器后端      http://localhost:8000  (/docs)
#   2. Java 市场分析后端      http://localhost:8080  (/health)
#   3. 估算器前端             http://localhost:3000
#   4. 市场分析前端           http://localhost:3001
#   5. 公共门户首页           http://localhost:3002
#
# 用法（Git Bash）:
#   bash start_all.sh          # 启动全部服务（前台等待，Ctrl+C 停止由本脚本启动的服务）
#   bash stop_all.sh           # 或在另一个终端执行停止脚本
#
# 行为说明:
#   - 若某个端口已有服务在运行，自动跳过（复用现有服务，不会重复启动）；
#   - 单个服务启动失败不会再拖垮其他服务，脚本会继续等待其余服务；
#   - Ctrl+C 仅停止由本脚本启动的进程，外部已运行的服务不受影响。
#
# 可用环境变量覆盖默认路径:
#   CONDA_PYTHON   conda house_price 环境的 python 路径
#   JAVA_HOME      JDK 17+ 路径（默认使用 PyCharm 自带 JBR）
# =============================================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$ROOT/logs"
PID_DIR="$LOG_DIR/pids"
mkdir -p "$PID_DIR"

# ---- 工具链路径（可被环境变量覆盖） ----------------------------------------
PYTHON="${CONDA_PYTHON:-/d/anaconda/envs/house_price/python.exe}"
export JAVA_HOME="${JAVA_HOME:-D:\\Install\\Ideal\\PyCharm 2024.1.7\\jbr}"
MVN="$ROOT/tools/maven/bin/mvn"

# Git Bash 下 npm 可能不在 PATH，优先 npm，退回 npm.cmd
if command -v npm >/dev/null 2>&1; then NPM="npm"
elif command -v npm.cmd >/dev/null 2>&1; then NPM="npm.cmd"
else
  echo "[ERROR] 找不到 npm，请确认 Node.js 已安装并加入 PATH。"
  exit 1
fi

log() { echo "[$(date +%H:%M:%S)] $*"; }

# ---- 服务启动函数 -----------------------------------------------------------
PIDS=()
start_service() {
  local name="$1"; shift
  local workdir="$1"; shift
  log "启动 $name ..."
  ( cd "$workdir" && "$@" ) >"$LOG_DIR/$name.log" 2>&1 &
  local pid=$!
  echo "$pid" >"$PID_DIR/$name.pid"
  PIDS+=("$pid")
  log "  -> $name 已启动 (PID $pid)，日志: logs/$name.log"
}

port_alive() { curl -s -m 2 "$1" >/dev/null 2>&1; }

stop_all() {
  log "正在停止由本脚本启动的服务 ..."
  for pid in "${PIDS[@]:-}"; do
    [ -n "$pid" ] && { taskkill //PID "$pid" //T //F >/dev/null 2>&1 || kill "$pid" 2>/dev/null; }
  done
  rm -f "$PID_DIR"/*.pid 2>/dev/null
  log "已停止。"
  exit 0
}
trap stop_all INT TERM

# ---- 前置检查 ---------------------------------------------------------------
[ -x "$PYTHON" ] || { echo "[ERROR] 找不到 conda python: $PYTHON （可设 CONDA_PYTHON 覆盖）"; exit 1; }
[ -f "$ROOT/tools/maven/bin/mvn" ] || { echo "[ERROR] 找不到 Maven: tools/maven"; exit 1; }
[ -d "$ROOT/node_modules" ] || { log "检测到未安装前端依赖，执行 npm install ..."; ( cd "$ROOT" && "$NPM" install ); }

log "JAVA_HOME = $JAVA_HOME"
log "Python    = $PYTHON"

# ---- 启动五个服务（端口已被占用且可响应时自动跳过复用） ---------------------
# 格式: 名称 | 健康检查URL | 目录 | 命令...
if port_alive "http://localhost:8000/health"; then
  log "Python 估算器后端已在运行 (:8000)，跳过启动，复用现有服务。"
else
  start_service "python_backend" "$ROOT/property_value_estimator/python_backend" \
    "$PYTHON" run.py
fi

if port_alive "http://localhost:8080/health"; then
  log "Java 市场分析后端已在运行 (:8080)，跳过启动，复用现有服务。"
else
  start_service "java_backend" "$ROOT/property_market_analysis/backend_java" \
    "$MVN" spring-boot:run
fi

if port_alive "http://localhost:3000/"; then
  log "估算器前端已在运行 (:3000)，跳过启动，复用现有服务。"
else
  start_service "estimator_front" "$ROOT/property_value_estimator/front" \
    "$NPM" run dev
fi

if port_alive "http://localhost:3001/"; then
  log "市场分析前端已在运行 (:3001)，跳过启动，复用现有服务。"
else
  start_service "analysis_front" "$ROOT/property_market_analysis/fronted" \
    "$NPM" run dev
fi

if port_alive "http://localhost:3002/"; then
  log "门户首页已在运行 (:3002)，跳过启动，复用现有服务。"
else
  start_service "portal" "$ROOT/common_front" \
    "$NPM" run dev
fi

# ---- 等待本脚本启动的服务就绪 ------------------------------------------------
wait_port() {
  local name="$1" url="$2" tries="${3:-60}"
  for _ in $(seq 1 "$tries"); do
    if port_alive "$url"; then
      log "  ✓ $name 就绪: $url"
      return 0
    fi
    sleep 2
  done
  log "  ! $name 等待超时，请查看 logs/ 目录下对应日志"
  return 1
}

if [ "${#PIDS[@]}" -gt 0 ]; then
  echo
  log "等待服务就绪（Java 后端首次编译可能较慢）..."
  for f in "$PID_DIR"/*.pid; do
    [ -e "$f" ] || continue
    name="$(basename "$f" .pid)"
    case "$name" in
      python_backend)  wait_port "Python 后端  " "http://localhost:8000/health" ;;
      java_backend)    wait_port "Java 后端    " "http://localhost:8080/health" 90 ;;
      estimator_front) wait_port "估算器前端  " "http://localhost:3000/" ;;
      analysis_front)  wait_port "市场分析前端" "http://localhost:3001/" ;;
      portal)          wait_port "门户首页    " "http://localhost:3002/" ;;
    esac
  done
fi

echo
echo "=============================================================="
echo "  服务入口："
echo "    门户首页        http://localhost:3002   （推荐入口）"
echo "    价值估算器      http://localhost:3000"
echo "    市场分析        http://localhost:3001"
echo "    Python API      http://localhost:8000/docs"
echo "    Java API        http://localhost:8080/health"
echo "  日志目录: logs/   按 Ctrl+C 停止由本脚本启动的服务"
echo "=============================================================="

# 前台等待所有子进程；单个服务异常退出只会提示，不会拖垮其他服务
if [ "${#PIDS[@]}" -gt 0 ]; then
  wait
  log "由本脚本启动的服务已全部退出。"
else
  log "所有服务均已在运行，无需启动。按 Ctrl+C 退出（不会停止外部服务）。"
  # 没有子进程时仅等待用户中断
  while true; do sleep 3600; done
fi
