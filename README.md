# FMS Operations & Release Portal (`fms-ops-portal`)

Plataforma web de gestión operativa para equipos de desarrollo y soporte, construida con **Monolito Modular (Hexagonal + DDD)** en **Java 21 + Spring Boot 3.4 + PostgreSQL 16 + Flyway** y **Feature-Sliced Design (FSD)** en **React 19 + TypeScript + TailwindCSS v4**.

## Estructura del repositorio

```text
proyecto-propio/
├── docker-compose.yml        # PostgreSQL 16 para desarrollo local
├── .gitlab-ci.yml            # Pipeline CI (backend Maven Java 21 + frontend Vite)
├── scripts/
│   └── mvn21.ps1             # Ejecuta Maven con JDK 21 sin alterar JAVA_HOME global
├── fms-ops-portal-api/       # Backend Java 21 / Spring Boot 3.4 / Flyway
└── fms-ops-portal-ui/        # Frontend React 19 / TypeScript / TailwindCSS v4
```

## Arranque local rápido

1. **Levantar PostgreSQL 16:**
   ```powershell
   docker compose up -d
   ```
2. **Arrancar Backend (aislado con Java 21):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\mvn21.ps1 spring-boot:run
   ```
   * En el primer arranque se crea el usuario `admin` con una contraseña temporal impresa en consola.
   * Swagger UI: `http://localhost:4188/swagger-ui.html`
3. **Arrancar Frontend:**
   ```powershell
   cd .\fms-ops-portal-ui
   npm install
   npm run dev
   ```
   * Portal web: `http://localhost:5173`

## Pruebas automatizadas

```powershell
# Backend (JUnit 5 + Mockito + MockMvc)
powershell -ExecutionPolicy Bypass -File .\scripts\mvn21.ps1 test
```

## Roadmap por Fases
- [x] **Fase 1:** Fundación, PostgreSQL + Flyway `V1`, Seguridad (`HttpOnly; SameSite=Strict`, `X-FMS-Workspace: 1`), RBAC (`ADMIN`, `LEADER` por área, `MEMBER`), áreas dinámicas y shell institucional React.
- [x] **Fase 2:** Tiquetes — Importación CSV/Excel con *dry-run diff*, asignación multi-área, tablero Kanban (`@dnd-kit`), State Pattern y auditoría.
- [x] **Fase 3:** CSRs, integración GitLab API v4 (cifrado AES-GCM + WireMock) y solicitudes UAT/ETC.
- [x] **Fase 4:** Despliegues, Semáforo *Release Readiness* reactivo a eventos de dominio y Notas de Versión `.docx` (Apache POI).
- [x] **Fase 5:** Radar Operativo, Mi Espacio + Línea de Tiempo E2E, Documentos/Manuales y Anuncios (RBAC estricto `LEADER`).
