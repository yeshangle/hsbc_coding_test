"""岭回归房价预测模型的加载、预测与元数据查询。"""

from __future__ import annotations

import warnings
from pathlib import Path
from typing import Any

import joblib
import numpy as np


FEATURE_COLUMNS = [
    "square_footage",
    "bedrooms",
    "bathrooms",
    "year_built",
    "lot_size",
    "distance_to_city_center",
    "school_rating",
]


class RidgeModelService:
    """保存已加载模型，避免处理每次请求时重复读取模型文件。"""

    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self._model_bundle: dict[str, Any] | None = None

    @property
    def is_loaded(self) -> bool:
        return self._model_bundle is not None

    def load(self) -> None:
        """加载并校验训练项目生成的本地可信模型文件。"""
        if not self.model_path.is_file():
            raise FileNotFoundError(f"岭回归模型文件不存在: {self.model_path}")

        model_bundle = joblib.load(self.model_path)
        if model_bundle.get("model_type") != "ridge_regression":
            raise ValueError("模型文件不是岭回归模型")
        if model_bundle.get("feature_names") != FEATURE_COLUMNS:
            raise ValueError("模型特征顺序与预测服务不一致")

        model = model_bundle.get("model")
        if model is None or not hasattr(model, "predict"):
            raise ValueError("模型文件中缺少可用的预测模型")
        if hasattr(model, "feature_names_in_"):
            trained_features = list(model.feature_names_in_)
            if trained_features != FEATURE_COLUMNS:
                raise ValueError("模型训练字段与预测服务字段不一致")

        self._model_bundle = model_bundle

    def _get_bundle(self) -> dict[str, Any]:
        if self._model_bundle is None:
            raise RuntimeError("岭回归模型尚未加载")
        return self._model_bundle

    def predict(self, samples: list[dict[str, Any]]) -> np.ndarray:
        """按训练时的字段顺序构造 NumPy 数组并预测，无需 pandas。"""
        model_bundle = self._get_bundle()
        features = np.asarray(
            [
                [sample[column] for column in FEATURE_COLUMNS]
                for sample in samples
            ],
            dtype=np.float64,
        )
        # 模型使用 DataFrame 训练，因此 sklearn 会对 NumPy 输入提示字段名警告。
        # 字段顺序已在上方显式固定，该提示不影响预测结果，避免写入无用日志。
        with warnings.catch_warnings():
            warnings.filterwarnings(
                "ignore",
                message="X does not have valid feature names.*",
                category=UserWarning,
            )
            predictions = model_bundle["model"].predict(features)
        if not np.isfinite(predictions).all():
            raise ValueError("模型产生了无效预测结果")
        return predictions

    def model_info(self) -> dict[str, Any]:
        """只返回模型元数据，不暴露不可序列化的 sklearn 模型对象。"""
        bundle = self._get_bundle()
        return {
            "model_type": bundle["model_type"],
            "alpha": bundle.get("alpha"),
            "feature_names": bundle["feature_names"],
            "coefficients": bundle["coefficients"],
            "standardized_coefficients": bundle.get(
                "standardized_coefficients"
            ),
            "intercept": bundle["intercept"],
            "training_rows": bundle["training_rows"],
            "performance_metrics": {
                "training_metrics": bundle.get("training_metrics"),
                "validation_metrics": bundle.get("validation_metrics"),
                "overfitting_analysis": bundle.get("overfitting_analysis"),
                "cross_validation": bundle.get("cross_validation"),
            },
        }
