package com.hsbc.portal.market.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.util.concurrent.TimeUnit;

@Configuration
@EnableConfigurationProperties(ModelServerProperties.class)
public class AppConfig {

    /** 调用模型服务用的 RestClient，带连接/读取超时。 */
    @Bean
    public RestClient modelRestClient(ModelServerProperties props) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(props.connectTimeoutMs());
        factory.setReadTimeout(props.readTimeoutMs());
        return RestClient.builder()
                .baseUrl(props.url())
                .requestFactory(factory)
                .build();
    }

    /** Caffeine 缓存：统计结果与 what-if 结果缓存，默认 10 分钟过期。 */
    @Bean
    public CacheManager cacheManager(
            @Value("${cache.ttl-minutes:10}") long ttlMinutes,
            @Value("${cache.max-size:500}") long maxSize) {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        manager.setCaffeine(Caffeine.newBuilder()
                .expireAfterWrite(ttlMinutes, TimeUnit.MINUTES)
                .maximumSize(maxSize)
                .recordStats());
        return manager;
    }
}
