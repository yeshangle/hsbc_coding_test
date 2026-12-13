package com.hsbc.portal.market.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 模型服务配置，绑定 application.yml 中的 model.server.* 配置项。
 */
@ConfigurationProperties(prefix = "model.server")
public record ModelServerProperties(
        String url,
        int connectTimeoutMs,
        int readTimeoutMs
) {
}
