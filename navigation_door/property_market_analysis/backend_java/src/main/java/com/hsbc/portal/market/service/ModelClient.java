package com.hsbc.portal.market.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.hsbc.portal.market.model.HouseFeatures;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * 模型服务客户端：调用任务一的回归模型容器
 * （application.yml -> model.server.url）。
 */
@Service
public class ModelClient {

    private final RestClient restClient;

    public ModelClient(RestClient modelRestClient) {
        this.restClient = modelRestClient;
    }

    /**
     * 请求模型服务预测价格。
     *
     * @throws ModelServerException 网络错误 / 超时 / 非 2xx 响应 / 无法解析结果
     */
    public double predictPrice(HouseFeatures features) {
        JsonNode response;
        try {
            response = restClient.post()
                    .body(features)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException e) {
            throw new ModelServerException("无法调用模型服务: " + e.getMessage(), e);
        }

        return extractPrice(response);
    }

    /** 兼容多种上游返回结构：{"price":x} / {"predicted_price":x} / {"prediction":x} / {"predictions":[x]} / 裸数值。 */
    private double extractPrice(JsonNode node) {
        if (node == null) {
            throw new ModelServerException("模型服务返回了空响应");
        }
        if (node.isNumber()) {
            return node.asDouble();
        }
        if (node.isArray() && !node.isEmpty()) {
            return extractPrice(node.get(0));
        }
        if (node.isObject()) {
            for (String key : new String[]{"predicted_price", "price", "prediction", "value"}) {
                JsonNode v = node.get(key);
                if (v != null && v.isNumber()) {
                    return v.asDouble();
                }
            }
            JsonNode predictions = node.get("predictions");
            if (predictions != null) {
                return extractPrice(predictions);
            }
        }
        throw new ModelServerException("无法从模型服务响应中解析预测价格: " + node);
    }

    public static class ModelServerException extends RuntimeException {
        public ModelServerException(String message) {
            super(message);
        }

        public ModelServerException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
