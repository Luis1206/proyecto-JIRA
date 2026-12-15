package com.fms.portal.shared.infrastructure.web;

import java.time.Instant;
import java.util.Map;

public record ErrorResponse(
        Instant timestamp,
        int status,
        String code,
        String message,
        Map<String, String> fieldErrors
) {
    public static ErrorResponse of(int status, String code, String message) {
        return new ErrorResponse(Instant.now(), status, code, message, null);
    }

    public static ErrorResponse validation(Map<String, String> fieldErrors) {
        return new ErrorResponse(Instant.now(), 400, "VALIDATION_ERROR", "Solicitud invalida", fieldErrors);
    }
}
