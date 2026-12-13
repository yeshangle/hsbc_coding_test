"""冒烟测试：桩掉模型服务后验证全部 API 端点。运行: .venv/Scripts/python.exe smoke_test.py"""

from fastapi.testclient import TestClient

import app.model_client as mc
import app.routes as routes
from app.main import app


async def fake_predict(f):
    return 487500.0, "mock-v1"


mc.predict_price = fake_predict
routes.predict_price = fake_predict

c = TestClient(app)

resp = c.post(
    "/api/predict",
    json={
        "square_footage": 2200,
        "bedrooms": 4,
        "bathrooms": 2.5,
        "year_built": 2008,
        "lot_size": 9600,
        "distance_to_city_center": 7.0,
        "school_rating": 8.8,
    },
)
print("predict:", resp.status_code, resp.json())

bad = c.post("/api/predict", json={"square_footage": -1, "foo": 1})
print("bad:", bad.status_code, bad.json()["detail"]["code"],
      len(bad.json()["detail"]["details"]), "errors")

h = c.get("/api/history")
print("history:", h.status_code, "total=", h.json()["total"])

b = c.post(
    "/api/predict/batch",
    json={
        "items": [
            {"square_footage": 1500, "bedrooms": 3, "bathrooms": 2, "year_built": 1995,
             "lot_size": 6000, "distance_to_city_center": 12, "school_rating": 7},
            {"square_footage": 3200, "bedrooms": 5, "bathrooms": 3.5, "year_built": 2018,
             "lot_size": 12000, "distance_to_city_center": 3, "school_rating": 9.2},
        ]
    },
)
ids = [x["id"] for x in b.json()]
print("batch:", b.status_code, "ids:", ids)

cmp_resp = c.post("/api/history/compare", json=ids)
print("compare:", cmp_resp.status_code, len(cmp_resp.json()), "entries")

print("fields:", len(c.get("/api/fields").json()["fields"]), "fields")
