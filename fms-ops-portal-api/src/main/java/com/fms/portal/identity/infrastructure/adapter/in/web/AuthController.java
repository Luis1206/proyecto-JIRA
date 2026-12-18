package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.in.AuthUseCase;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthUseCase authUseCase;
    private final String cookieName;
    private final Duration sessionTtl;
    private final boolean cookieSecure;

    public AuthController(
            AuthUseCase authUseCase,
            @Value("${fms.security.session-cookie-name:fms-session}") String cookieName,
            @Value("${fms.security.session-ttl-hours:12}") long sessionTtlHours,
            @Value("${fms.security.cookie-secure:false}") boolean cookieSecure
    ) {
        this.authUseCase = authUseCase;
        this.cookieName = cookieName;
        this.sessionTtl = Duration.ofHours(sessionTtlHours);
        this.cookieSecure = cookieSecure;
    }

    public record LoginRequest(
            @NotBlank(message = "El usuario es obligatorio") String username,
            @NotBlank(message = "La contrasena es obligatoria") String password
    ) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "La contrasena actual es obligatoria") String currentPassword,
            @NotBlank(message = "La nueva contrasena es obligatoria") String newPassword
    ) {}

    public record AuthMeResponse(MemberDto member) {}

    @GetMapping("/me")
    public AuthMeResponse me(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof Member member)) {
            return new AuthMeResponse(null);
        }
        return new AuthMeResponse(MemberDto.from(member));
    }

    @PostMapping("/login")
    public AuthMeResponse login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        AuthUseCase.LoginResult result = authUseCase.login(request.username(), request.password());
        writeSessionCookie(response, result.rawSessionToken(), sessionTtl);
        return new AuthMeResponse(MemberDto.from(result.member()));
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(Authentication authentication, HttpServletResponse response) {
        if (authentication != null && authentication.getCredentials() instanceof String rawToken) {
            authUseCase.logout(rawToken);
        }
        writeSessionCookie(response, "", Duration.ZERO);
        return Map.of("ok", true);
    }

    @PostMapping("/password")
    public AuthMeResponse changeOwnPassword(
            @AuthenticationPrincipal Member current,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse response
    ) {
        AuthUseCase.LoginResult result = authUseCase.changeOwnPassword(
                current,
                request.currentPassword(),
                request.newPassword()
        );
        writeSessionCookie(response, result.rawSessionToken(), sessionTtl);
        return new AuthMeResponse(MemberDto.from(result.member()));
    }

    private void writeSessionCookie(HttpServletResponse response, String token, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(cookieName, token)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Strict")
                .path("/api/v1")
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
