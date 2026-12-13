package com.hsbc.portal.market.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/**
 * 房屋特征。与任务一模型服务的入参契约保持一致，
 * 字段校验规则与 Python 端 HouseFeatures 对齐。
 */
public record HouseFeatures(
        @NotNull @Positive
        @JsonProperty("square_footage") Double squareFootage,

        @NotNull @Min(1)
        @JsonProperty("bedrooms") Integer bedrooms,

        @NotNull @DecimalMin("0.0")
        @JsonProperty("bathrooms") Double bathrooms,

        @NotNull @Min(1800) @Max(2100)
        @JsonProperty("year_built") Integer yearBuilt,

        @NotNull @Positive
        @JsonProperty("lot_size") Double lotSize,

        @NotNull @DecimalMin("0.0")
        @JsonProperty("distance_to_city_center") Double distanceToCityCenter,

        @NotNull @DecimalMin("0.0") @DecimalMax("10.0")
        @JsonProperty("school_rating") Double schoolRating
) {
}
