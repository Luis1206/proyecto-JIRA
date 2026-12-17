package com.fms.portal.announcements.infrastructure.adapter.in.web;

import com.fms.portal.announcements.application.service.AnnouncementService;
import com.fms.portal.identity.domain.model.Member;
import com.fms.portal.identity.domain.model.Role;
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
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AnnouncementController.class)
@Import({SecurityConfig.class, SessionCookieAuthenticationFilter.class, GlobalExceptionHandler.class})
class AnnouncementControllerWebTest {

    @Autowired private MockMvc mockMvc;
    @MockitoBean private AuthUseCase authUseCase;
    @MockitoBean private AnnouncementService announcementService;

    @Test
    void createAnnouncement_asAdmin_isForbidden() throws Exception {
        Member admin = Member.create("admin", "Admin", "h", Role.ADMIN, AreaCode.of("FTS"), false);
        when(authUseCase.resolveSession("admin-tok")).thenReturn(Optional.of(admin));

        mockMvc.perform(post("/api/v1/announcements")
                        .header("X-FMS-Workspace", "1")
                        .cookie(new Cookie("fms-session", "admin-tok"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Aviso\",\"body\":\"Contenido\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void createAnnouncement_asMember_isForbidden() throws Exception {
        Member member = Member.create("luis", "Luis", "h", Role.MEMBER, AreaCode.of("FTS"), false);
        when(authUseCase.resolveSession("member-tok")).thenReturn(Optional.of(member));

        mockMvc.perform(post("/api/v1/announcements")
                        .header("X-FMS-Workspace", "1")
                        .cookie(new Cookie("fms-session", "member-tok"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Aviso\",\"body\":\"Contenido\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void createAnnouncement_asLeader_returns201() throws Exception {
        Member leader = Member.create("nestor", "Nestor", "h", Role.LEADER, AreaCode.of("FTS"), false);
        when(authUseCase.resolveSession("leader-tok")).thenReturn(Optional.of(leader));
        when(announcementService.create(any(), anyString(), anyString(), any(), any(), any(), any(), anyBoolean(), anyBoolean()))
                .thenReturn(new AnnouncementService.AnnouncementView(
                        UUID.randomUUID(), "Aviso", "Contenido", "IMPORTANT", "DEPLOYMENT_WINDOW",
                        "GLOBAL", null, null, false, true, "Nestor", List.of(), 1, Map.of(), List.of(), Instant.now()
                ));

        mockMvc.perform(post("/api/v1/announcements")
                        .header("X-FMS-Workspace", "1")
                        .cookie(new Cookie("fms-session", "leader-tok"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Aviso\",\"body\":\"Contenido\"}"))
                .andExpect(status().isCreated());
    }
}
