package com.hsbc.portal.market.controller;

import com.hsbc.portal.market.service.DatasetService;
import com.hsbc.portal.market.service.ModelClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 健康检查。
 */
@RestController
public class HealthController {

    private final DatasetService datasetService;
    private final String modelServerUrl;

    public HealthController(DatasetService datasetService,
                            @Value("${model.server.url}") String modelServerUrl) {
        this.datasetService = datasetService;
        this.modelServerUrl = modelServerUrl;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "datasetSize", datasetService.count(),
                "modelServerUrl", modelServerUrl);
    }
}
