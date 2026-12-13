"""生成合成住房数据集 housing.csv（500 条，固定随机种子保证可复现）。

运行: python scripts/generate_dataset.py
价格生成公式仅用于演示数据，与任务一的模型无关。
"""

import csv
import random
from pathlib import Path

random.seed(42)

OUT = Path(__file__).resolve().parent.parent / "src" / "main" / "resources" / "data" / "housing.csv"
OUT.parent.mkdir(parents=True, exist_ok=True)

rows = []
for i in range(1, 501):
    sqft = random.gauss(2100, 700)
    sqft = min(max(sqft, 600), 5200)
    bedrooms = min(max(int(sqft / 650) + random.randint(-1, 1), 1), 6)
    bathrooms = round(min(max(bedrooms * 0.75 + random.uniform(-0.5, 0.5), 1.0), 5.0) * 2) / 2
    year_built = int(min(max(random.gauss(1998, 22), 1920), 2024))
    lot_size = min(max(random.gauss(9000, 3500), 2500), 26000)
    distance = min(max(random.gauss(9, 6), 0.3), 40)
    school = min(max(random.gauss(7.2, 1.6), 1.0), 10.0)
    school = round(school, 1)

    price = (
        180 * sqft
        + 12000 * bedrooms
        + 8000 * bathrooms
        + 900 * (year_built - 1950)
        + 3.2 * lot_size
        - 9500 * distance
        + 26000 * school
        + random.gauss(0, 45000)
    )
    price = max(round(price, -3), 80000)

    rows.append(
        {
            "id": i,
            "square_footage": round(sqft),
            "bedrooms": bedrooms,
            "bathrooms": bathrooms,
            "year_built": year_built,
            "lot_size": round(lot_size),
            "distance_to_city_center": round(distance, 1),
            "school_rating": school,
            "price": int(price),
        }
    )

with OUT.open("w", newline="", encoding="utf-8") as fh:
    writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)

print(f"generated {len(rows)} rows -> {OUT}")
