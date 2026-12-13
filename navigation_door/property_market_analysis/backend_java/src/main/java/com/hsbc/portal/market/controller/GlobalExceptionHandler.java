package com.hsbc.portal.market.controller;

import com.hsbc.portal.market.dto.ApiError;
import com.hsbc.portal.market.service.ModelClient;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.List;
import java.util.Map;

/**
 * 全局异常处理：统一错误响应格式。
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    /** 请求体校验失败（422），附带字段级明细。 */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        List<Map<String, String>> details = ex.getBindingResult().getFieldErrors().stream()
                .map(this::toDetail)
                .toList();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(new ApiError("VALIDATION_ERROR", "请求参数校验失败，请检查表单字段。", details));
    }

    /** 业务参数错误（400），如不支持的维度 / 排序字段。 */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiError> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest()
                .body(ApiError.of("BAD_REQUEST", ex.getMessage()));
    }

    /** 模型服务调用失败（502）。 */
    @ExceptionHandler(ModelClient.ModelServerException.class)
    public ResponseEntity<ApiError> handleModelServer(ModelClient.ModelServerException ex) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(ApiError.of("MODEL_SERVER_ERROR", ex.getMessage()));
    }

    private Map<String, String> toDetail(FieldError error) {
        return Map.of(
                "field", error.getField(),
                "message", error.getDefaultMessage() == null ? "invalid" : error.getDefaultMessage());
    }
}
