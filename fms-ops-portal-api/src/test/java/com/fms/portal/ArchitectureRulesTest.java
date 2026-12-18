package com.fms.portal;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

@AnalyzeClasses(packages = "com.fms.portal", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureRulesTest {

    @ArchTest
    static final ArchRule domainShouldNotDependOnSpringOrJpa =
            noClasses()
                    .that().resideInAPackage("..domain..")
                    .should().dependOnClassesThat()
                    .resideInAnyPackage(
                            "org.springframework..",
                            "jakarta.persistence..",
                            "..infrastructure..",
                            "..application.."
                    );

    @ArchTest
    static final ArchRule releasesShouldNotAccessTicketsInfrastructure =
            noClasses()
                    .that().resideInAPackage("com.fms.portal.releases..")
                    .should().dependOnClassesThat()
                    .resideInAPackage("com.fms.portal.tickets.infrastructure..");

    @ArchTest
    static final ArchRule dashboardShouldNotAccessOtherModulesInfrastructure =
            noClasses()
                    .that().resideInAPackage("com.fms.portal.dashboard..")
                    .should().dependOnClassesThat()
                    .resideInAnyPackage(
                            "com.fms.portal.tickets.infrastructure..",
                            "com.fms.portal.releases.infrastructure..",
                            "com.fms.portal.identity.infrastructure.."
                    );

    @ArchTest
    static final ArchRule hexagonalApplicationServicesShouldNotDependOnInfrastructure =
            noClasses()
                    .that().resideInAnyPackage(
                            "com.fms.portal.identity.application..",
                            "com.fms.portal.knowledge.application..",
                            "com.fms.portal.announcements.application..",
                            "com.fms.portal.dashboard.application.."
                    )
                    .should().dependOnClassesThat()
                    .resideInAPackage("..infrastructure..");
}
