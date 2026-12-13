package com.hsbc.portal.market.dto;

/**
 * 统一错误响应。
 */
public record ApiError(String code, String message, Object details) {
    public static ApiError of(String code, String message) {
        return new ApiError(code, message, null);
    }
}
