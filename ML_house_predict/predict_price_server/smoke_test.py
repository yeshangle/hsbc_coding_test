"""启动临时 API 进程并验证三个端点，结束后自动关闭服务。"""

from __future__ import annotations

import json
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path


SERVER_ROOT = Path(__file__).resolve().parent


def call_api(port: int, path: str, payload: dict | None = None) -> tuple[int, dict]:
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}{path}",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST" if payload is not None else "GET",
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return response.status, json.loads(response.read().decode("utf-8"))


def main() -> None:
    # 选择当前空闲端口，避免与已有服务冲突。
    with socket.socket() as server_socket:
        server_socket.bind(("127.0.0.1", 0))
        port = server_socket.getsockname()[1]

    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
        ],
        cwd=SERVER_ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        # 启动阶段包含模型加载，最多等待 30 秒。
        for _ in range(60):
            if process.poll() is not None:
                logs = process.stdout.read() if process.stdout else ""
                raise RuntimeError(f"API 启动失败:\n{logs}")
            try:
                status, health = call_api(port, "/price_predict/health")
                if status == 200:
                    break
            except urllib.error.URLError:
                time.sleep(0.5)
        else:
            raise TimeoutError("等待 API 健康检查超时")

        sample = {
            "square_footage": 2200,
            "bedrooms": 4,
            "bathrooms": 2.5,
            "year_built": 2008,
            "lot_size": 9600,
            "distance_to_city_center": 7.0,
            "school_rating": 8.8,
        }
        single_status, single = call_api(port, "/price_predict/predict", sample)
        batch_status, batch = call_api(
            port,
            "/price_predict/predict",
            {"samples": [sample, {**sample, "square_footage": 1550}]},
        )
        info_status, info = call_api(port, "/price_predict/model_info")

        assert health["model_loaded"] is True
        assert single_status == 200 and single["predicted_price"] > 0
        assert batch_status == 200 and batch["count"] == 2
        assert len(batch["predictions"]) == 2
        assert info_status == 200 and info["model_type"] == "ridge_regression"
        assert "validation_metrics" in info["performance_metrics"]

        print("健康检查:", json.dumps(health, ensure_ascii=False))
        print("单条预测:", json.dumps(single, ensure_ascii=False))
        print("批量预测:", json.dumps(batch, ensure_ascii=False))
        print("模型信息: model_type=", info["model_type"], "alpha=", info["alpha"])
        print("SMOKE TEST PASSED")
    finally:
        # 无论测试成功或失败，都不留下后台 API 进程。
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


if __name__ == "__main__":
    main()
