package com.fms.portal.shared.domain;

import java.util.regex.Pattern;

public record AreaCode(String value) {

    private static final Pattern VALID_PATTERN = Pattern.compile("^[A-Z0-9_-]{2,16}$");

    public AreaCode {
        if (value == null || value.isBlank()) {
            throw DomainException.badRequest("INVALID_AREA_CODE", "El codigo de area es obligatorio.");
        }
        value = value.trim().toUpperCase();
        if (!VALID_PATTERN.matcher(value).matches()) {
            throw DomainException.badRequest(
                    "INVALID_AREA_CODE",
                    "El codigo de area debe tener entre 2 y 16 caracteres alfanumericos en mayuscula."
            );
        }
    }

    public static AreaCode of(String raw) {
        return new AreaCode(raw);
    }
}
