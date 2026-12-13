package com.hsbc.portal.market.controller;

import com.hsbc.portal.market.dto.MarketSummary;
import com.hsbc.portal.market.dto.PagedResponse;
import com.hsbc.portal.market.dto.SegmentStat;
import com.hsbc.portal.market.dto.WhatIfRequest;
import com.hsbc.portal.market.dto.WhatIfResponse;
import com.hsbc.portal.market.model.House;
import com.hsbc.portal.market.service.DatasetService;
import com.hsbc.portal.market.service.ExportService;
import com.hsbc.portal.market.service.StatsService;
import com.hsbc.portal.market.service.WhatIfService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

/**
 * 市场分析 REST API。
 */
@RestController
@RequestMapping("/api/market")
public class MarketController {

    private static final Set<String> SORTABLE_FIELDS = Set.of(
            "price", "squareFootage", "bedrooms", "bathrooms",
            "yearBuilt", "lotSize", "distanceToCityCenter", "schoolRating");

    private final DatasetService datasetService;
    private final StatsService statsService;
    private final WhatIfService whatIfService;
    private final ExportService exportService;

    public MarketController(DatasetService datasetService, StatsService statsService,
                            WhatIfService whatIfService, ExportService exportService) {
        this.datasetService = datasetService;
        this.statsService = statsService;
        this.whatIfService = whatIfService;
        this.exportService = exportService;
    }

    /** 汇总统计（结果缓存）。 */
    @GetMapping("/summary")
    public MarketSummary summary(
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) Integer minBedrooms,
            @RequestParam(required = false) Integer maxBedrooms,
            @RequestParam(required = false) Double maxDistance,
            @RequestParam(required = false) Double minSchoolRating) {
        return statsService.summarize(new StatsService.MarketFilter(
                minPrice, maxPrice, minBedrooms, maxBedrooms, maxDistance, minSchoolRating));
    }

    /** 细分市场统计：dimension = bedrooms | distance | era | price。 */
    @GetMapping("/segments")
    public List<SegmentStat> segments(
            @RequestParam(defaultValue = "bedrooms") String dimension,
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) Integer minBedrooms,
            @RequestParam(required = false) Integer maxBedrooms,
            @RequestParam(required = false) Double maxDistance,
            @RequestParam(required = false) Double minSchoolRating) {
        return statsService.segments(dimension, new StatsService.MarketFilter(
                minPrice, maxPrice, minBedrooms, maxBedrooms, maxDistance, minSchoolRating));
    }

    /** 价格分布直方图。 */
    @GetMapping("/distribution")
    public List<MarketSummary.PriceBucket> distribution(
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice) {
        return statsService.distribution(
                new StatsService.MarketFilter(minPrice, maxPrice, null, null, null, null));
    }

    /** 数据表格：分页 + 排序 + 过滤。 */
    @GetMapping("/data")
    public PagedResponse<House> data(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "price") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) Integer minBedrooms,
            @RequestParam(required = false) Integer maxBedrooms,
            @RequestParam(required = false) Double maxDistance,
            @RequestParam(required = false) Double minSchoolRating) {

        if (!SORTABLE_FIELDS.contains(sortBy)) {
            throw new IllegalArgumentException(
                    "不支持的排序字段: " + sortBy + "（可选: " + SORTABLE_FIELDS + "）");
        }
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);

        List<House> filtered = new StatsService.MarketFilter(
                minPrice, maxPrice, minBedrooms, maxBedrooms, maxDistance, minSchoolRating)
                .apply(datasetService.findAll());

        Comparator<House> comparator = comparatorOf(sortBy);
        if ("desc".equalsIgnoreCase(sortDir)) {
            comparator = comparator.reversed();
        }
        List<House> sorted = filtered.stream().sorted(comparator).toList();

        int from = Math.min(safePage * safeSize, sorted.size());
        int to = Math.min(from + safeSize, sorted.size());
        return new PagedResponse<>(sorted.size(), safePage, safeSize, sorted.subList(from, to));
    }

    /** What-if 分析：固定其他特征，扫描单个字段观察预测价格变化。 */
    @PostMapping("/what-if")
    public WhatIfResponse whatIf(@Valid @RequestBody WhatIfRequest request) {
        return whatIfService.analyze(request);
    }

    /** 导出 CSV（与当前过滤条件一致）。 */
    @GetMapping("/export/csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) Integer minBedrooms,
            @RequestParam(required = false) Integer maxBedrooms,
            @RequestParam(required = false) Double maxDistance,
            @RequestParam(required = false) Double minSchoolRating) {
        List<House> filtered = new StatsService.MarketFilter(
                minPrice, maxPrice, minBedrooms, maxBedrooms, maxDistance, minSchoolRating)
                .apply(datasetService.findAll());
        byte[] csv = exportService.toCsv(filtered).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"housing_market.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv);
    }

    private Comparator<House> comparatorOf(String sortBy) {
        return switch (sortBy) {
            case "squareFootage" -> Comparator.comparingDouble(House::squareFootage);
            case "bedrooms" -> Comparator.comparingInt(House::bedrooms);
            case "bathrooms" -> Comparator.comparingDouble(House::bathrooms);
            case "yearBuilt" -> Comparator.comparingInt(House::yearBuilt);
            case "lotSize" -> Comparator.comparingDouble(House::lotSize);
            case "distanceToCityCenter" -> Comparator.comparingDouble(House::distanceToCityCenter);
            case "schoolRating" -> Comparator.comparingDouble(House::schoolRating);
            default -> Comparator.comparingDouble(House::price);
        };
    }
}
