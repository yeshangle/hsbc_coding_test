package com.hsbc.portal.market.dto;

import java.util.List;

/**
 * What-if 分析结果：基准预测价 + 每个扫描取值的预测价与差额。
 */
public record WhatIfResponse(
        double baselinePrice,
        String varyField,
        List<Point> points
) {
    public record Point(double value, double predictedPrice, double deltaVsBaseline) {
    }
}
