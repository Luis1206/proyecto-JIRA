package com.fms.portal;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = {UserDetailsServiceAutoConfiguration.class})
public class FmsOpsPortalApplication {

    public static void main(String[] args) {
        SpringApplication.run(FmsOpsPortalApplication.class, args);
    }
}
