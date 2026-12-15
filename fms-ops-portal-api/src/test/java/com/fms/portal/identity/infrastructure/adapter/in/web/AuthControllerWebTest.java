package com.fms.portal.identity.infrastructure.adapter.in.web;

import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
import com.fms.portal.identity.domain.port.in.AreaUseCase;
import com.fms.portal.identity.domain.port.in.AuthUseCase;
import com.fms.portal.shared.domain.AreaCode;
import com.fms.portal.shared.infrastructure.security.SecurityConfig;
import com.fms.portal.shared.infrastructure.security.SessionCookieAuthenticationFilter;
import com.fms.portal.shared.infrastructure.web.GlobalExceptionHandler;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {AuthController.class, AreaController.class})
@Import({SecurityConfig.class, SessionCookieAuthenticationFilter.class, GlobalExceptionHandler.class})
class AuthControllerWebTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthUseCase authUseCase;

    @MockitoBean
    private AreaUseCase areaUseCase;

    @Test
    void login_withoutWorkspaceHeader_returns403() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"TempPass1234\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_HEADER_REQUIRED"));
    }

    @Test
    void login_validRequest_setsHttpOnlyStrictCookie() throws Exception {
        Member admin = Member.create("admin", "Admin FMS", "hash", Role.ADMIN, AreaCode.of("FTS"), true);
        when(authUseCase.login("admin", "TempPass1234"))
                .thenReturn(new AuthUseCase.LoginResult(admin, "opaque-token-123"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-FMS-Workspace", "1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"TempPass1234\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("fms-session=opaque-token-123")))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("HttpOnly")))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("SameSite=Strict")))
                .andExpect(jsonPath("$.member.username").value("admin"))
                .andExpect(jsonPath("$.member.mustChangePassword").value(true));
    }

    @Test
    void mustChangePassword_blocksProtectedEndpoints() throws Exception {
        Member admin = Member.create("admin", "Admin FMS", "hash", Role.ADMIN, AreaCode.of("FTS"), true);
        when(authUseCase.resolveSession("temp-token")).thenReturn(Optional.of(admin));

        mockMvc.perform(get("/api/v1/areas")
                        .cookie(new Cookie("fms-session", "temp-token")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PASSWORD_CHANGE_REQUIRED"));
    }
}
