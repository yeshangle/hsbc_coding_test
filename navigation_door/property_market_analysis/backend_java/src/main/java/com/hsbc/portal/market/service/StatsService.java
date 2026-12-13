package com.hsbc.portal.market.service;

import com.hsbc.portal.market.dto.MarketSummary;
import com.hsbc.portal.market.dto.SegmentStat;
import com.hsbc.portal.market.model.House;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 统计服务：基于内存数据集计算汇总统计与细分市场统计。
 * 计算结果按过滤器组合缓存（Caffeine），重复查询直接命中缓存。
 */
@Service
public class StatsService {

    private final DatasetService datasetService;

    public StatsService(DatasetService datasetService) {
        this.datasetService = datasetService;
    }

    /**
     * 市场汇总统计。过滤器参数参与缓存 key。
     */
    @Cacheable(cacheNames = "marketSummary", key = "#filter.cacheKey()")
    public MarketSummary summarize(MarketFilter filter) {
        List<House> filtered = filter.apply(datasetService.findAll());
        if (filtered.isEmpty()) {
            return new MarketSummary(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, List.of());
        }

        List<Double> prices = filtered.stream().map(House::price).sorted().toList();
        double avgPrice = mean(prices);
        double median = percentile(prices, 0.5);

        return new MarketSummary(
                filtered.size(),
                round2(avgPrice),
                round2(median),
                round2(prices.get(0)),
                round2(prices.get(prices.size() - 1)),
                round2(mean(filtered.stream().map(h -> h.price() / h.squareFootage()).toList())),
                round2(mean(filtered.stream().map(House::squareFootage).toList())),
                round2(mean(filtered.stream().map(h -> (double) h.bedrooms()).toList())),
                round2(mean(filtered.stream().map(House::bathrooms).toList())),
                round2(mean(filtered.stream().map(House::schoolRating).toList())),
                round2(mean(filtered.stream().map(House::distanceToCityCenter).toList())),
                round2(mean(filtered.stream().map(h -> (double) h.yearBuilt()).toList())),
                priceDistribution(prices));
    }

    /**
     * 按维度（bedrooms / distance / era / price）分组统计细分市场。
     */
    @Cacheable(cacheNames = "marketSegments", key = "#dimension + '|' + #filter.cacheKey()")
    public List<SegmentStat> segments(String dimension, MarketFilter filter) {
        Function<House, String> classifier = switch (dimension) {
            case "bedrooms" -> House::bedroomSegment;
            case "distance" -> House::distanceSegment;
            case "era" -> House::eraSegment;
            case "price" -> House::priceSegment;
            default -> throw new IllegalArgumentException(
                    "不支持的维度: " + dimension + "（可选: bedrooms, distance, era, price）");
        };

        List<House> filtered = filter.apply(datasetService.findAll());

        Map<String, List<House>> grouped = filtered.stream()
                .collect(Collectors.groupingBy(classifier, LinkedHashMap::new, Collectors.toList()));

        return grouped.entrySet().stream()
                .map(e -> {
                    List<House> group = e.getValue();
                    List<Double> prices = group.stream().map(House::price).sorted().toList();
                    return new SegmentStat(
                            e.getKey(),
                            group.size(),
                            round2(mean(prices)),
                            round2(percentile(prices, 0.5)),
                            round2(mean(group.stream().map(h -> h.price() / h.squareFootage()).toList())),
                            round2(mean(group.stream().map(House::squareFootage).toList())),
                            round2(mean(group.stream().map(House::schoolRating).toList())));
                })
                .sorted(Comparator.comparing(SegmentStat::segment))
                .toList();
    }

    /** 价格分布直方图（10 等宽桶）。 */
    @Cacheable(cacheNames = "priceDistribution", key = "#filter.cacheKey()")
    public List<MarketSummary.PriceBucket> distribution(MarketFilter filter) {
        List<Double> prices = filter.apply(datasetService.findAll())
                .stream().map(House::price).sorted().toList();
        return priceDistribution(prices);
    }

    private List<MarketSummary.PriceBucket> priceDistribution(List<Double> sortedPrices) {
        if (sortedPrices.isEmpty()) return List.of();
        double min = sortedPrices.get(0);
        double max = sortedPrices.get(sortedPrices.size() - 1);
        int bucketCount = 10;
        double width = Math.max((max - min) / bucketCount, 1);

        Map<String, Long> buckets = new LinkedHashMap<>();
        for (int i = 0; i < bucketCount; i++) {
            double lo = min + i * width;
            double hi = (i == bucketCount - 1) ? max + 1 : lo + width;
            long count = sortedPrices.stream().filter(p -> p >= lo && p < hi).count();
            buckets.put(String.format("%.0f-%.0f", lo / 1000, hi / 1000) + "k", count);
        }
        return buckets.entrySet().stream()
                .map(e -> new MarketSummary.PriceBucket(e.getKey(), e.getValue()))
                .toList();
    }

    static double mean(List<Double> values) {
        return values.stream().mapToDouble(Double::doubleValue).average().orElse(0);
    }

    static double percentile(List<Double> sorted, double p) {
        if (sorted.isEmpty()) return 0;
        int idx = (int) Math.round(p * (sorted.size() - 1));
        return sorted.get(idx);
    }

    static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    /**
     * 过滤器：所有条件可空，空表示不过滤。
     */
    public record MarketFilter(
            Double minPrice, Double maxPrice,
            Integer minBedrooms, Integer maxBedrooms,
            Double maxDistance, Double minSchoolRating) {

        public static MarketFilter none() {
            return new MarketFilter(null, null, null, null, null, null);
        }

        public List<House> apply(List<House> source) {
            return source.stream()
                    .filter(h -> minPrice == null || h.price() >= minPrice)
                    .filter(h -> maxPrice == null || h.price() <= maxPrice)
                    .filter(h -> minBedrooms == null || h.bedrooms() >= minBedrooms)
                    .filter(h -> maxBedrooms == null || h.bedrooms() <= maxBedrooms)
                    .filter(h -> maxDistance == null || h.distanceToCityCenter() <= maxDistance)
                    .filter(h -> minSchoolRating == null || h.schoolRating() >= minSchoolRating)
                    .toList();
        }

        public String cacheKey() {
            return minPrice + "|" + maxPrice + "|" + minBedrooms + "|" + maxBedrooms
                    + "|" + maxDistance + "|" + minSchoolRating;
        }
    }
}
