package com.hsbc.portal.market;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;

@EnableCaching
@SpringBootApplication
public class PropertyMarketAnalysisApplication {

    public static void main(String[] args) {
        SpringApplication.run(PropertyMarketAnalysisApplication.class, args);
    }
}
