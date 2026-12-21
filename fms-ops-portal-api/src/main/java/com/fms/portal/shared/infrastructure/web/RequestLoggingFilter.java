package com.fms.portal.shared.infrastructure.web;

import com.fms.portal.identity.domain.model.Member;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLoggingFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    private static final String TRACE_ID_HEADER = "X-Trace-Id";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String traceId = UUID.randomUUID().toString().substring(0, 8);
        MDC.put("traceId", traceId);
        MDC.put("user", "anon");
        response.setHeader(TRACE_ID_HEADER, traceId);

        long startMs = System.currentTimeMillis();
        try {
            filterChain.doFilter(request, response);
        } finally {
            if ("anon".equals(MDC.get("user"))) {
                MDC.put("user", resolveUsername());
            }

            String path = request.getRequestURI();
            if (path.startsWith("/api/")) {
                long durationMs = System.currentTimeMillis() - startMs;
                int status = response.getStatus();
                if (status >= 500) {
                    log.error("{} {} -> {} ({} ms)", request.getMethod(), path, status, durationMs);
                } else if (status >= 400) {
                    log.warn("{} {} -> {} ({} ms)", request.getMethod(), path, status, durationMs);
                } else {
                    log.info("{} {} -> {} ({} ms)", request.getMethod(), path, status, durationMs);
                }
            }
            MDC.clear();
        }
    }

    private String resolveUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Member member) {
            return member.getUsername();
        }
        return "anon";
    }
}
