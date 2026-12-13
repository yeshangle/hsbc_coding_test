"""使用 scikit-learn 训练房屋价格线性回归模型。

使用重复 5 折交叉验证评估模型的泛化能力和稳定性，并统计每次拟合的
特征权重波动。随后使用全部 train_data 拟合最终模型；test_data 仅用于预测。
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import RepeatedKFold, cross_validate


FEATURE_COLUMNS = [
    "square_footage",
    "bedrooms",
    "bathrooms",
    "year_built",
    "lot_size",
    "distance_to_city_center",
    "school_rating",
]
TARGET_COLUMN = "price"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_TRAIN_DATA = PROJECT_ROOT / "train_data" / "House Price Dataset.csv"
DEFAULT_TEST_DATA = PROJECT_ROOT / "test_data" / "Test Data For Prediction.csv"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
DEFAULT_MODEL_PATH = ARTIFACTS_DIR / "linear_regression.joblib"
DEFAULT_METRICS_PATH = ARTIFACTS_DIR / "linear_regression_metrics.json"
DEFAULT_PREDICTIONS_PATH = ARTIFACTS_DIR / "linear_regression_predictions.csv"


def _validate_data(data: pd.DataFrame, require_target: bool = False) -> None:
    """检查必要字段、空数据、非数值及缺失值。"""
    required_columns = FEATURE_COLUMNS.copy()
    if require_target:
        required_columns.append(TARGET_COLUMN)

    missing_columns = [column for column in required_columns if column not in data]
    if missing_columns:
        raise ValueError(f"数据缺少字段: {', '.join(missing_columns)}")
    if data.empty:
        raise ValueError("输入数据不能为空")

    selected = data.loc[:, required_columns]
    if selected.isna().any().any():
        raise ValueError("输入数据不能包含缺失值")
    try:
        values = selected.to_numpy(dtype=np.float64)
    except (TypeError, ValueError) as exc:
        raise ValueError("所有特征和房价都必须是数值") from exc
    if not np.isfinite(values).all():
        raise ValueError("输入数据不能包含无穷值")


def load_model(model_path: str | Path = DEFAULT_MODEL_PATH) -> dict[str, Any]:
    """加载训练时保存的本地模型文件，供预测服务使用。"""
    return joblib.load(model_path)


def predict_prices(
    data: pd.DataFrame,
    model_bundle: dict[str, Any],
) -> np.ndarray:
    """使用已训练模型预测 DataFrame 中每条样本的房价。"""
    _validate_data(data)
    if model_bundle.get("feature_names") != FEATURE_COLUMNS:
        raise ValueError("模型特征配置与当前代码不一致")
    model: LinearRegression = model_bundle["model"]
    return model.predict(data.loc[:, FEATURE_COLUMNS])


def _cross_validate_model(
    model: LinearRegression,
    features: pd.DataFrame,
    target: pd.Series,
    n_splits: int,
    n_repeats: int,
    random_state: int,
) -> dict[str, Any]:
    """重复执行 K 折交叉验证，并统计指标及特征权重的稳定性。"""
    if n_splits < 2:
        raise ValueError("交叉验证折数必须至少为 2")
    if n_splits > len(features):
        raise ValueError("交叉验证折数不能超过训练样本数")
    if n_repeats < 1:
        raise ValueError("交叉验证重复次数必须至少为 1")

    # RepeatedKFold 会用不同的随机划分重复完整的 5 折验证。
    # 例如 5 折重复 5 次共拟合 25 次，可降低单次分折偶然性的影响。
    splitter = RepeatedKFold(
        n_splits=n_splits,
        n_repeats=n_repeats,
        random_state=random_state,
    )
    results = cross_validate(
        estimator=model,
        X=features,
        y=target,
        cv=splitter,
        scoring={
            "mae": "neg_mean_absolute_error",
            "rmse": "neg_root_mean_squared_error",
            "r2": "r2",
        },
        return_train_score=True,
        # 保留每折模型，仅用于分析系数稳定性，不作为最终部署模型。
        return_estimator=True,
        n_jobs=-1,
    )

    # scikit-learn 将 MAE/RMSE 记录为负分数，这里统一转换回正数误差。
    training_scores: dict[str, np.ndarray] = {}
    validation_scores: dict[str, np.ndarray] = {}
    for metric in ("mae", "rmse", "r2"):
        sign = -1.0 if metric in ("mae", "rmse") else 1.0
        training_scores[metric] = sign * results[f"train_{metric}"]
        validation_scores[metric] = sign * results[f"test_{metric}"]

    total_fits = n_splits * n_repeats
    folds = []
    for result_index in range(total_fits):
        folds.append(
            {
                # 每 n_splits 次拟合构成一轮完整的交叉验证。
                "repeat": result_index // n_splits + 1,
                "fold": result_index % n_splits + 1,
                "training_metrics": {
                    metric: float(training_scores[metric][result_index])
                    for metric in training_scores
                },
                "validation_metrics": {
                    metric: float(validation_scores[metric][result_index])
                    for metric in validation_scores
                },
            }
        )

    # 普通线性回归没有 alpha 可调；权重是否随训练样本变化而剧烈波动，
    # 是判断小样本不稳定和多重共线性的重要辅助信息。
    fitted_coefficients = np.vstack(
        [estimator.coef_ for estimator in results["estimator"]]
    )
    coefficient_stability = {}
    for feature_index, feature_name in enumerate(FEATURE_COLUMNS):
        feature_weights = fitted_coefficients[:, feature_index]
        coefficient_stability[feature_name] = {
            "mean": float(np.mean(feature_weights)),
            "std": float(np.std(feature_weights)),
            "min": float(np.min(feature_weights)),
            "max": float(np.max(feature_weights)),
            # 不同拟合中权重正负号发生变化时，应重点检查共线性和样本量。
            "sign_changes": bool(
                np.any(feature_weights > 0) and np.any(feature_weights < 0)
            ),
        }

    # 均值用于比较整体表现，标准差用于衡量不同划分下的稳定性。
    return {
        "n_splits": n_splits,
        "n_repeats": n_repeats,
        "total_fits": total_fits,
        "folds": folds,
        "training_metrics_mean": {
            metric: float(np.mean(scores))
            for metric, scores in training_scores.items()
        },
        "training_metrics_std": {
            metric: float(np.std(scores)) for metric, scores in training_scores.items()
        },
        "validation_metrics_mean": {
            metric: float(np.mean(scores))
            for metric, scores in validation_scores.items()
        },
        "validation_metrics_std": {
            metric: float(np.std(scores))
            for metric, scores in validation_scores.items()
        },
        "coefficient_stability": coefficient_stability,
    }


def _overfitting_analysis(
    training_metrics: dict[str, float],
    validation_metrics: dict[str, float],
) -> dict[str, Any]:
    """通过训练/验证平均表现的差距提供启发式过拟合风险提示。"""
    r2_gap = training_metrics["r2"] - validation_metrics["r2"]
    mae_gap = validation_metrics["mae"] - training_metrics["mae"]
    rmse_gap = validation_metrics["rmse"] - training_metrics["rmse"]
    train_rmse = training_metrics["rmse"]
    rmse_ratio = validation_metrics["rmse"] / train_rmse if train_rmse > 0 else None

    # 阈值仅用于快速提示，不是严格的统计检验。
    if r2_gap >= 0.2 or (rmse_ratio is not None and rmse_ratio >= 1.5):
        risk_level = "high"
        message = "训练集表现明显优于验证集，存在较高的过拟合风险"
    elif r2_gap >= 0.1 or (rmse_ratio is not None and rmse_ratio >= 1.2):
        risk_level = "medium"
        message = "训练集与验证集表现有一定差距，建议进一步检查过拟合"
    else:
        risk_level = "low"
        message = "训练集与验证集表现接近，暂未发现明显过拟合"

    return {
        "r2_gap": float(r2_gap),
        "mae_gap": float(mae_gap),
        "rmse_gap": float(rmse_gap),
        "validation_to_training_rmse_ratio": (
            float(rmse_ratio) if rmse_ratio is not None else None
        ),
        "risk_level": risk_level,
        "message": message,
        "note": "该判断基于交叉验证均值，仍需结合各折标准差评估稳定性",
    }


def train_model(
    train_data_path: str | Path = DEFAULT_TRAIN_DATA,
    model_path: str | Path = DEFAULT_MODEL_PATH,
    metrics_path: str | Path = DEFAULT_METRICS_PATH,
    n_splits: int = 5,
    n_repeats: int = 5,
    random_state: int = 42,
) -> dict[str, Any]:
    """使用重复交叉验证评估模型，再用全部数据训练最终模型。"""
    data = pd.read_csv(train_data_path)
    _validate_data(data, require_target=True)
    if len(data) < 2:
        raise ValueError("至少需要两条训练样本")

    features = data.loc[:, FEATURE_COLUMNS]
    target = data[TARGET_COLUMN]
    cross_validation = _cross_validate_model(
        model=LinearRegression(),
        features=features,
        target=target,
        n_splits=n_splits,
        n_repeats=n_repeats,
        random_state=random_state,
    )
    training_metrics = cross_validation["training_metrics_mean"]
    validation_metrics = cross_validation["validation_metrics_mean"]
    overfitting_analysis = _overfitting_analysis(
        training_metrics, validation_metrics
    )

    # 重复交叉验证只改善评估可靠性，不会改变模型本身或减少过拟合。
    # 最终对外服务的模型仍使用全部带标签数据训练。
    final_model = LinearRegression()
    final_model.fit(features, target)

    # 未进行特征缩放，因此 coef_ 可直接解释为原始量纲下的权重。
    coefficients = {
        name: float(weight) for name, weight in zip(FEATURE_COLUMNS, final_model.coef_)
    }
    model_bundle = {
        "model_type": "linear_regression",
        "model": final_model,
        "feature_names": FEATURE_COLUMNS.copy(),
        "target_name": TARGET_COLUMN,
        "coefficients": coefficients,
        "intercept": float(final_model.intercept_),
        "training_rows": len(data),
        "cross_validation": cross_validation,
        "training_metrics": training_metrics,
        "validation_metrics": validation_metrics,
        "overfitting_analysis": overfitting_analysis,
    }

    model_path = Path(model_path)
    metrics_path = Path(metrics_path)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model_bundle, model_path)
    with metrics_path.open("w", encoding="utf-8") as metrics_file:
        json.dump(
            {
                "training_rows": len(data),
                "n_splits": n_splits,
                "n_repeats": n_repeats,
                "random_state": random_state,
                "cross_validation": cross_validation,
                "training_metrics": training_metrics,
                "validation_metrics": validation_metrics,
                "overfitting_analysis": overfitting_analysis,
                "coefficients": coefficients,
                "intercept": float(final_model.intercept_),
            },
            metrics_file,
            ensure_ascii=False,
            indent=2,
        )
        metrics_file.write("\n")
    return model_bundle


def predict_file(
    model_path: str | Path = DEFAULT_MODEL_PATH,
    test_data_path: str | Path = DEFAULT_TEST_DATA,
    output_path: str | Path = DEFAULT_PREDICTIONS_PATH,
) -> pd.DataFrame:
    """预测 test_data 中无标签的 CSV，并保存样本编号和预测房价。"""
    model_bundle = load_model(model_path)
    test_data = pd.read_csv(test_data_path)
    predictions = predict_prices(test_data, model_bundle)
    result = pd.DataFrame(
        {
            "id": np.arange(1, len(predictions) + 1),
            "predicted_price": np.round(predictions, 2),
        }
    )

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(output_path, index=False)
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="训练房屋价格线性回归模型")
    parser.add_argument("--train-data", type=Path, default=DEFAULT_TRAIN_DATA)
    parser.add_argument("--test-data", type=Path, default=DEFAULT_TEST_DATA)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL_PATH)
    parser.add_argument("--metrics", type=Path, default=DEFAULT_METRICS_PATH)
    parser.add_argument("--predictions", type=Path, default=DEFAULT_PREDICTIONS_PATH)
    parser.add_argument("--n-splits", type=int, default=5, help="每轮交叉验证折数")
    parser.add_argument("--n-repeats", type=int, default=5, help="交叉验证重复次数")
    parser.add_argument("--random-state", type=int, default=42)
    args = parser.parse_args()

    model_bundle = train_model(
        train_data_path=args.train_data,
        model_path=args.model,
        metrics_path=args.metrics,
        n_splits=args.n_splits,
        n_repeats=args.n_repeats,
        random_state=args.random_state,
    )
    predictions = predict_file(args.model, args.test_data, args.predictions)

    cross_validation = model_bundle["cross_validation"]
    training_metrics = model_bundle["training_metrics"]
    validation_metrics = model_bundle["validation_metrics"]
    validation_std = cross_validation["validation_metrics_std"]
    overfitting = model_bundle["overfitting_analysis"]
    n_splits = cross_validation["n_splits"]
    n_repeats = cross_validation["n_repeats"]

    print(f"\n模型已保存: {args.model}")
    print(f"评估方式: {n_splits} 折交叉验证，重复 {n_repeats} 次")
    print(
        "重复交叉验证训练集平均指标: "
        f"MAE={training_metrics['mae']:.2f}, "
        f"RMSE={training_metrics['rmse']:.2f}, "
        f"R2={training_metrics['r2']:.4f}"
    )
    print(
        "重复交叉验证验证集平均指标: "
        f"MAE={validation_metrics['mae']:.2f}, "
        f"RMSE={validation_metrics['rmse']:.2f}, "
        f"R2={validation_metrics['r2']:.4f}"
    )
    # 标准差越小，说明模型在不同数据划分上的表现越稳定。
    print(
        "验证集指标标准差: "
        f"MAE={validation_std['mae']:.2f}, "
        f"RMSE={validation_std['rmse']:.2f}, "
        f"R2={validation_std['r2']:.4f}"
    )
    print("\n每轮各折验证集指标:")
    for fold in cross_validation["folds"]:
        fold_metrics = fold["validation_metrics"]
        print(
            f"  第 {fold['repeat']} 轮第 {fold['fold']} 折: "
            f"MAE={fold_metrics['mae']:.2f}, "
            f"RMSE={fold_metrics['rmse']:.2f}, "
            f"R2={fold_metrics['r2']:.4f}"
        )

    rmse_ratio = overfitting["validation_to_training_rmse_ratio"]
    rmse_ratio_text = "N/A" if rmse_ratio is None else f"{rmse_ratio:.4f}"
    print("\n过拟合诊断:")
    print(f"  R2 差距（训练 - 验证）: {overfitting['r2_gap']:.4f}")
    print(f"  MAE 差距（验证 - 训练）: {overfitting['mae_gap']:.2f}")
    print(f"  RMSE 差距（验证 - 训练）: {overfitting['rmse_gap']:.2f}")
    print(f"  验证/训练 RMSE 比值: {rmse_ratio_text}")
    print(f"  风险等级: {overfitting['risk_level']}")
    print(f"  判断: {overfitting['message']}")
    print(f"  注意: {overfitting['note']}")

    print("\n最终模型特征权重（原始量纲）:")
    for feature, coefficient in model_bundle["coefficients"].items():
        print(f"  {feature}: {coefficient:.6f}")
    print(f"  intercept: {model_bundle['intercept']:.6f}")

    # 只在同一个特征的多次拟合之间比较波动，不直接比较不同量纲的 std。
    print("\n交叉验证特征权重稳定性（均值 ± 标准差）:")
    for feature, stability in cross_validation["coefficient_stability"].items():
        print(
            f"  {feature}: {stability['mean']:.6f} ± {stability['std']:.6f}, "
            f"范围=[{stability['min']:.6f}, {stability['max']:.6f}], "
            f"符号变化={stability['sign_changes']}"
        )

    print(f"\n交叉验证指标和特征权重已保存: {args.metrics}")
    print(f"test_data 预测结果已保存: {args.predictions}")
    print(predictions.to_string(index=False))


if __name__ == "__main__":
    main()
