package com.hsbc.portal.market.model;

/**
 * 数据集中的一条住房记录（housing.csv 的一行）。
 */
public record House(
        long id,
        double squareFootage,
        int bedrooms,
        double bathrooms,
        int yearBuilt,
        double lotSize,
        double distanceToCityCenter,
        double schoolRating,
        double price
) {
    /** 卧室数细分市场。 */
    public String bedroomSegment() {
        return switch (bedrooms) {
            case 1, 2 -> "1-2 室";
            case 3 -> "3 室";
            case 4 -> "4 室";
            default -> "5 室及以上";
        };
    }

    /** 距市中心距离细分市场。 */
    public String distanceSegment() {
        if (distanceToCityCenter < 5) return "市中心 (<5km)";
        if (distanceToCityCenter < 10) return "近郊 (5-10km)";
        if (distanceToCityCenter < 20) return "远郊 (10-20km)";
        return "外围 (>20km)";
    }

    /** 建造年代细分市场。 */
    public String eraSegment() {
        if (yearBuilt < 1970) return "1970 年前";
        if (yearBuilt < 1990) return "1970-1989";
        if (yearBuilt < 2010) return "1990-2009";
        return "2010 年后";
    }

    /** 价格区间细分市场。 */
    public String priceSegment() {
        if (price < 300_000) return "< 30 万";
        if (price < 500_000) return "30-50 万";
        if (price < 800_000) return "50-80 万";
        if (price < 1_200_000) return "80-120 万";
        return ">= 120 万";
    }

    public HouseFeatures toFeatures() {
        return new HouseFeatures(squareFootage, bedrooms, bathrooms, yearBuilt,
                lotSize, distanceToCityCenter, schoolRating);
    }
}
