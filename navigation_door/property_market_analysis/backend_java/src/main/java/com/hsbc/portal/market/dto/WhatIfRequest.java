package com.hsbc.portal.market.dto;

import com.hsbc.portal.market.model.HouseFeatures;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * What-if 分析请求：一条基准房屋特征 + 需要扫描对比的字段。
 */
public record WhatIfRequest(
        @NotNull @Valid HouseFeatures baseline,
        /** 要扫描的字段名，如 square_footage / school_rating / distance_to_city_center */
        @NotNull String varyField,
        /** 扫描取值列表；为空时使用该字段的默认等距取值 */
        List<Double> varyValues
) {
}
