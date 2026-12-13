package com.hsbc.portal.market.service;

import com.hsbc.portal.market.dto.WhatIfRequest;
import com.hsbc.portal.market.dto.WhatIfResponse;
import com.hsbc.portal.market.model.HouseFeatures;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * What-if 分析服务：固定其他特征，对某个字段做扫描，
 * 逐点调用模型服务观察预测价格变化。
 */
@Service
public class WhatIfService {

    private final ModelClient modelClient;

    public WhatIfService(ModelClient modelClient) {
        this.modelClient = modelClient;
    }

    public WhatIfResponse analyze(WhatIfRequest request) {
        HouseFeatures baseline = request.baseline();
        double baselinePrice = modelClient.predictPrice(baseline);

        List<Double> values = (request.varyValues() != null && !request.varyValues().isEmpty())
                ? request.varyValues()
                : defaultValues(request.varyField(), baseline);

        List<WhatIfResponse.Point> points = new ArrayList<>();
        for (double value : values) {
            HouseFeatures varied = withField(baseline, request.varyField(), value);
            double price = modelClient.predictPrice(varied);
            points.add(new WhatIfResponse.Point(
                    value, round2(price), round2(price - baselinePrice)));
        }
        return new WhatIfResponse(round2(baselinePrice), request.varyField(), points);
    }

    /** 未显式给出扫描值时，基于基准值生成 9 个等距取值。 */
    private List<Double> defaultValues(String field, HouseFeatures baseline) {
        double center = switch (field) {
            case "square_footage" -> baseline.squareFootage();
            case "bedrooms" -> baseline.bedrooms();
            case "bathrooms" -> baseline.bathrooms();
            case "year_built" -> baseline.yearBuilt();
            case "lot_size" -> baseline.lotSize();
            case "distance_to_city_center" -> baseline.distanceToCityCenter();
            case "school_rating" -> baseline.schoolRating();
            default -> throw new IllegalArgumentException("不支持的扫描字段: " + field);
        };
        double step = switch (field) {
            case "square_footage" -> 250;
            case "bedrooms" -> 1;
            case "bathrooms" -> 0.5;
            case "year_built" -> 5;
            case "lot_size" -> 1500;
            case "distance_to_city_center" -> 2;
            case "school_rating" -> 1;
            default -> 1;
        };

        List<Double> values = new ArrayList<>();
        for (int i = -4; i <= 4; i++) {
            double v = center + i * step;
            if (isValid(field, v)) {
                values.add(round2(v));
            }
        }
        return values;
    }

    private boolean isValid(String field, double v) {
        return switch (field) {
            case "square_footage", "lot_size" -> v > 0;
            case "bedrooms" -> v >= 1;
            case "bathrooms", "distance_to_city_center" -> v >= 0;
            case "year_built" -> v >= 1800 && v <= 2100;
            case "school_rating" -> v >= 0 && v <= 10;
            default -> true;
        };
    }

    private HouseFeatures withField(HouseFeatures base, String field, double value) {
        return switch (field) {
            case "square_footage" -> new HouseFeatures(value, base.bedrooms(), base.bathrooms(),
                    base.yearBuilt(), base.lotSize(), base.distanceToCityCenter(), base.schoolRating());
            case "bedrooms" -> new HouseFeatures(base.squareFootage(), (int) Math.round(value),
                    base.bathrooms(), base.yearBuilt(), base.lotSize(),
                    base.distanceToCityCenter(), base.schoolRating());
            case "bathrooms" -> new HouseFeatures(base.squareFootage(), base.bedrooms(), value,
                    base.yearBuilt(), base.lotSize(), base.distanceToCityCenter(), base.schoolRating());
            case "year_built" -> new HouseFeatures(base.squareFootage(), base.bedrooms(),
                    base.bathrooms(), (int) Math.round(value), base.lotSize(),
                    base.distanceToCityCenter(), base.schoolRating());
            case "lot_size" -> new HouseFeatures(base.squareFootage(), base.bedrooms(),
                    base.bathrooms(), base.yearBuilt(), value,
                    base.distanceToCityCenter(), base.schoolRating());
            case "distance_to_city_center" -> new HouseFeatures(base.squareFootage(), base.bedrooms(),
                    base.bathrooms(), base.yearBuilt(), base.lotSize(), value, base.schoolRating());
            case "school_rating" -> new HouseFeatures(base.squareFootage(), base.bedrooms(),
                    base.bathrooms(), base.yearBuilt(), base.lotSize(),
                    base.distanceToCityCenter(), value);
            default -> throw new IllegalArgumentException("不支持的扫描字段: " + field);
        };
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
