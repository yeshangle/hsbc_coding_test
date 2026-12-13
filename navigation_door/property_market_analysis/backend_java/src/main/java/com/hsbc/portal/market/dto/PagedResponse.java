package com.hsbc.portal.market.dto;

import java.util.List;

/**
 * 分页响应。
 */
public record PagedResponse<T>(
        long total,
        int page,
        int size,
        List<T> items
) {
}
