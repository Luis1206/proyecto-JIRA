package com.fms.portal.shared.domain;

public class DomainException extends RuntimeException {

    private final int httpStatus;
    private final String code;

    public DomainException(int httpStatus, String code, String message) {
        super(message);
        this.httpStatus = httpStatus;
        this.code = code;
    }

    public int getHttpStatus() {
        return httpStatus;
    }

    public String getCode() {
        return code;
    }

    public static DomainException badRequest(String code, String message) {
        return new DomainException(400, code, message);
    }

    public static DomainException unauthorized(String code, String message) {
        return new DomainException(401, code, message);
    }

    public static DomainException forbidden(String code, String message) {
        return new DomainException(403, code, message);
    }

    public static DomainException notFound(String code, String message) {
        return new DomainException(404, code, message);
    }

    public static DomainException conflict(String code, String message) {
        return new DomainException(409, code, message);
    }
}
