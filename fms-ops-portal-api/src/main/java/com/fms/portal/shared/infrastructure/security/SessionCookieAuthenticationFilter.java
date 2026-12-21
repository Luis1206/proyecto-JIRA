package com.fms.portal.shared.infrastructure.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.port.in.AuthUseCase;
import com.fms.portal.shared.infrastructure.web.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;

@Component
public class SessionCookieAuthenticationFilter extends OncePerRequestFilter {

    private static final Set<String> MUTATING_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final Set<String> PASSWORD_CHANGE_ALLOWED_PATHS = Set.of(
            "/api/v1/auth/me",
            "/api/v1/auth/logout",
            "/api/v1/auth/password"
    );

    private final AuthUseCase authUseCase;
    private final ObjectMapper objectMapper;
    private final String cookieName;

    public SessionCookieAuthenticationFilter(
            AuthUseCase authUseCase,
            ObjectMapper objectMapper,
            @Value("${fms.security.session-cookie-name:fms-session}") String cookieName
    ) {
        this.authUseCase = authUseCase;
        this.objectMapper = objectMapper;
        this.cookieName = cookieName;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String path = request.getRequestURI();

        if (path.startsWith("/api/v1/") && MUTATING_METHODS.contains(request.getMethod())) {
            String workspaceHeader = request.getHeader("X-FMS-Workspace");
            if (!"1".equals(workspaceHeader)) {
                writeError(response, 403, "CSRF_HEADER_REQUIRED", "Cabecera de seguridad X-FMS-Workspace requerida.");
                return;
            }
        }

        String rawToken = extractCookie(request, cookieName);
        if (rawToken != null) {
            Member member = authUseCase.resolveSession(rawToken).orElse(null);
            if (member != null) {
                if (member.isMustChangePassword() && path.startsWith("/api/v1/") && !PASSWORD_CHANGE_ALLOWED_PATHS.contains(path)) {
                    writeError(response, 403, "PASSWORD_CHANGE_REQUIRED", "Debes cambiar tu contrasena temporal antes de continuar.");
                    return;
                }

                var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + member.getRole().name()));
                var authentication = new UsernamePasswordAuthenticationToken(member, rawToken, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
                MDC.put("user", member.getUsername());
            }
        }

        filterChain.doFilter(request, response);
    }

    private String extractCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private void writeError(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(response.getWriter(), ErrorResponse.of(status, code, message));
    }
}
