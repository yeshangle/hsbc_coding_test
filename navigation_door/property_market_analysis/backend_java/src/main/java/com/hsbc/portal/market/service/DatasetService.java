package com.hsbc.portal.market.service;

import com.hsbc.portal.market.model.House;
import jakarta.annotation.PostConstruct;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * 数据集服务：启动时把 housing.csv 加载进内存，
 * 之后所有统计 / 筛选都基于内存数据，避免重复 IO。
 *
 * 注意：数据集仅在启动时加载一次。更新 housing.csv 后必须重启服务才能生效。
 */
@Service
public class DatasetService {

    private final Resource datasetResource;
    private List<House> houses = List.of();

    public DatasetService(@Value("${dataset.path}") Resource datasetResource) {
        this.datasetResource = datasetResource;
    }

    @PostConstruct
    void load() throws IOException {
        try (Reader reader = stripBom(new InputStreamReader(
                datasetResource.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = CSVFormat.DEFAULT.builder()
                     .setHeader()
                     .setSkipHeaderRecord(true)
                     .build()
                     .parse(reader)) {

            this.houses = parser.stream().map(DatasetService::toHouse).toList();
        }
    }

    /**
     * 去除 UTF-8 BOM：Excel 等工具保存的 CSV 常在文件开头带 ﻿，
     * 不去掉会导致表头第一列被解析为 "﻿id" 而取不到 id 列。
     */
    private static Reader stripBom(InputStreamReader reader) throws IOException {
        BufferedReader buffered = new BufferedReader(reader);
        buffered.mark(1);
        int first = buffered.read();
        if (first != 0xFEFF) {
            buffered.reset();
        }
        return buffered;
    }

    private static House toHouse(CSVRecord r) {
        return new House(
                Long.parseLong(r.get("id")),
                Double.parseDouble(r.get("square_footage")),
                Integer.parseInt(r.get("bedrooms")),
                Double.parseDouble(r.get("bathrooms")),
                Integer.parseInt(r.get("year_built")),
                Double.parseDouble(r.get("lot_size")),
                Double.parseDouble(r.get("distance_to_city_center")),
                Double.parseDouble(r.get("school_rating")),
                Double.parseDouble(r.get("price")));
    }

    /** 全量数据（只读）。 */
    public List<House> findAll() {
        return houses;
    }

    public long count() {
        return houses.size();
    }
}
