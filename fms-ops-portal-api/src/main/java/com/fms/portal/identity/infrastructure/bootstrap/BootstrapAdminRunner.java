package com.fms.portal.identity.infrastructure.bootstrap;

import com.fms.portal.identity.domain.port.in.AuthUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class BootstrapAdminRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);

    private final AuthUseCase authUseCase;

    public BootstrapAdminRunner(AuthUseCase authUseCase) {
        this.authUseCase = authUseCase;
    }

    @Override
    public void run(ApplicationArguments args) {
        authUseCase.bootstrapAdminIfEmpty().ifPresent(result -> {
            log.warn("============================================================");
            log.warn("FMS OPS PORTAL - FIRST SIGN-IN ADMIN CREATED");
            log.warn("Username           : {}", result.username());
            log.warn("Temporary password : {}", result.temporaryPassword());
            log.warn("Change the temporary password immediately after signing in.");
            log.warn("============================================================");
        });
    }
}
