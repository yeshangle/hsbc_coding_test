package com.hsbc.portal.market.dto;

import java.util.List;

/**
 * 市场汇总统计。
 */
public record MarketSummary(
        long totalCount,
        double avgPrice,
        double medianPrice,
        double minPrice,
        double maxPrice,
        double avgPricePerSqft,
        double avgSquareFootage,
        double avgBedrooms,
        double avgBathrooms,
        double avgSchoolRating,
        double avgDistanceToCityCenter,
        double avgYearBuilt,
        List<PriceBucket> priceDistribution
) {
    /** 价格分布直方图桶。 */
    public record PriceBucket(String range, long count) {
    }
}
