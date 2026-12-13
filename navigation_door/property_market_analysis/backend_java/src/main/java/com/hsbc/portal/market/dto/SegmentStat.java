package com.hsbc.portal.market.dto;

/**
 * 单个细分市场的统计。
 */
public record SegmentStat(
        String segment,
        long count,
        double avgPrice,
        double medianPrice,
        double avgPricePerSqft,
        double avgSquareFootage,
        double avgSchoolRating
) {
}
