# CiviTrack — Design Fidelity & Hybrid Architecture Audit (Phase 0)

> **Audit Scope**: Phase 0 inspection and design source recovery only. No existing Java classes, FXML views, CSS stylesheets, `pom.xml`, or database files were modified during Phase 0, and no Stitch interfaces were reconstructed from assumptions.

---

## 1. Executive Summary

1. **Google Stitch Link vs. Recovered `Interface/` Source**:
   - The provided Google Stitch link (`https://stitch.google.com/projects/12214097032197429188`) redirects to Google Sign-In (`accounts.google.com/ServiceLogin`) and cannot be fetched directly without Google account authentication.
   - However, the **exact original Google Stitch HTML/Markdown/Audit files** (`27` files total under `Interface/`) were located in the GitHub repository `Amuuuuuuuu/OOP-Project` on branch `interface/html` (commit `1660439c78680b60af2ce25abf3f211f2193b89e`) and organized into subdirectories on branch `test` (commit `51106c28f80bc67171b8203dc0b86fbfb338755f`). All `27` original `Interface/` files have been restored into `/app/applet/Interface/` intact without alteration.
2. **Architectural Divergence**: The current JavaFX desktop UI (`src/main/resources/fxml/` + `src/main/java/tn/civitrack/presentation/`) was previously generated as **24 generic native FXML forms/lists** rather than the agreed **Hybrid Architecture** (Native JavaFX desktop shell + JavaFX `WebView` rendering original Google Stitch HTML/CSS/JS + restricted JS-Java bridge + `CiviTrackApiClient`). Only `PublicMapView.fxml` uses a `WebView`, and only for a minimal inline Leaflet snippet.
3. **Dual Stack in Workspace**: Alongside the Java 27 / Maven / JavaFX / JDBC / MySQL 8.4 codebase, the workspace also contains a standalone Node.js + Express + React/Vite web prototype (`package.json`, `server.ts`, `server/`, `src/*.tsx`).
4. **Strong Authoritative Backend/Domain Core**: Java domain models (`model/`, `model/enums/`), JDBC DAOs (`dao/`), `TransactionManager`, business services (`service/`), `CiviTrackHttpServer`, `CiviTrackApiClient`, `SessionContext`, `Route`, `Navigator`, MySQL 8.4 DDL & integrity scripts (`Database/`), PlantUML diagrams (`PUML/`), and GitHub Actions workflows (`.github/workflows/`) already exist and remain the authoritative foundation.

---

## 2. Repository & Workspace Structure Audit

### 2.1 Root Directory Layout (`/app/applet`)
| Path | Type | Purpose & Status |
|---|---|---|
| `Interface/` *(Restored from `Amuuuuuuuu/OOP-Project` `test`)* | Directory | **27 original Stitch files**: `Admin/` (8), `Agent/` (4), `Citizen/` (3), `Public/` (6), `Shared/` (3), `Design-System/` (2), `Audit/` (1) |
| `.github/workflows/` | Directory | CI workflows (`civitrack-mysql-integrity.yml`, `mysql-ddl-validation.yml`, `plantuml-validation.yml`) |
| `Audit/` | Directory | Architecture/UML audit reports (`V10`–`V16`) and `CiviTrack_Correction_Plan_V16.md` |
| `Database/` | Directory | `01_CiviTrack_Schema_MySQL.sql` + `Database/tests/mysql-integrity-tests.sh` |
| `Documentation/` | Directory | `ARCHITECTURE_MAVEN_JAVAFX.md`, `DESIGN_FIDELITY_AUDIT.md` |
| `PUML/` | Directory | `CiviTrack_Architecture_V2.puml`, `CiviTrack_Control_Flow_V12.puml`, `CiviTrack_Diagramme_Classes_V14.puml`, `CiviTrack_Use_Case_Diagramme_General_V13.puml` |
| `public/assets/aistudio/` | Directory | `PLAN_FINALISATION_CIVITRACK_130c9384.md` |
| `src/main/java/tn/civitrack/` | Directory | Authoritative Java 27 backend, services, DAOs, models, HTTP client, and generic JavaFX UI |
| `src/main/resources/` | Directory | `css/` (`tokens.css`, `civitrack.css`) and `fxml/` (25 files). Missing `fonts/`, `icons/`, `images/`, and bundled web resources |
| `src/test/java/tn/civitrack/` | Directory | 4 JUnit 5 suites (`DomainInvariantsTest`, `InterventionServiceLogicTest`, `QuestionnaireServiceTest`, `SecurityAndNavigationTest`) |
| `pom.xml` | File | Maven config: Java 27, OpenJFX `26.0.2`, `jdk-jsobject`, MySQL Connector/J `9.6.0`, Jackson `2.20.1`, JUnit `5.11.4` |
| `server.ts`, `server/`, `src/*.tsx`, `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `metadata.json`, `bun.lock` | Mixed Web Files | Parallel React/Vite/Express web prototype (`civitrack-web`) |
| `target/` | Directory | Compiled `.class` files and copied resources synced into workspace |
| `README.md` | File | Minimal 2-line placeholder (`# OOP-Project / Project for university`) |

### 2.2 Repository Hygiene Findings
- **Missing `.git` in container**: No `.git` metadata exists inside `/app/applet`; Git operations cannot inspect local branches/commits directly without cloning/remote API.
- **Missing `.gitignore`**: No `.gitignore` file exists in `/app/applet` (`target/`, `dist/`, `node_modules/`, `private-storage/` are unprotected). Note that branch `test` of `Amuuuuuuuu/OOP-Project` already has a `.gitignore`, whereas `Amuuuuuuuu/test-OOP` (`main`) currently has `target/` synced into the tree.

---

## 3. Original Google Stitch Interface Inventory (`Interface/`)

All 27 files from `Amuuuuuuuu/OOP-Project` (`interface/html` / `test` SHA `51106c28f80bc67171b8203dc0b86fbfb338755f`) are now present in `/app/applet/Interface/`:

| Domain / Folder | Stitch File | Size | Built-in Chrome (`aside`/`header`/`main`) | Embedded `data:image` | Auth-Gated `lh3` Images | Current JavaFX Mapping (`Route`) |
|---|---|---:|---|---|---|---|
| **Design-System** | `Interface/Design-System/CIVITRACK_DESIGN_SYSTEM.md` | 19 KB | Markdown spec | — | — | Partial hex colors in `tokens.css` only |
| **Design-System** | `Interface/Design-System/civitrack_design_system_presentation_board.html` | 1.41 MB | `aside` + `header` | 3 | 0 | Not rendered |
| **Audit** | `Interface/Audit/CIVITRACK_AUDIT_REGISTER.md` | 4.7 KB | Audit register | — | — | Documents AD-01..AD-06 on Agent Dashboard |
| **Shared** | `Interface/Shared/civitrack_structure_d_application_shell.html` | 497 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `AppShell.fxml` |
| **Shared** | `Interface/Shared/civitrack_centre_de_notifications.html` | 533 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `NotificationsView.fxml` (`NOTIFICATIONS`) |
| **Shared** | `Interface/Shared/civitrack_mon_profil.html` | 559 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `ProfileView.fxml` (`PROFILE`) |
| **Public** | `Interface/Public/civitrack_connexion.html` | 941 KB | `header` + `main` | 2 | 0 | Replaced by generic `LoginView.fxml` (`LOGIN`) |
| **Public** | `Interface/Public/civitrack_inscription.html` | 936 KB | `aside` + `header` + `main` | 2 | 0 | Replaced by generic `RegisterView.fxml` (`REGISTER`) |
| **Public** | `Interface/Public/civitrack_carte_publique.html` | 968 KB | `aside` + `header` + `main` | 2 | 1 | Replaced by generic `PublicMapView.fxml` (`PUBLIC_MAP`) |
| **Public** | `Interface/Public/civitrack_d_tails_du_signalement_public.html` | 965 KB | `aside` + `header` + `main` | 2 | 6 | Replaced by generic `PublicReportDetailView.fxml` (`PUBLIC_REPORT_DETAIL`) |
| **Public** | `Interface/Public/civitrack_cr_er_un_signalement.html` | 1.00 MB | `header` + `main` | 2 | 4 | Replaced by generic `CreateReportWizardView.fxml` (`CREATE_REPORT_WIZARD`) |
| **Public** | `Interface/Public/civitrack_suivi_anonyme.html` | 942 KB | `aside` + `header` + `main` | 2 | 1 | Replaced by generic `AnonymousTrackView.fxml` (`ANONYMOUS_TRACK`) |
| **Citizen** | `Interface/Citizen/civitrack_tableau_de_bord_citoyen.html` | 516 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `CitizenDashboardView.fxml` (`CITIZEN_DASHBOARD`) |
| **Citizen** | `Interface/Citizen/civitrack_mes_signalements.html` | 546 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `MyReportsView.fxml` (`MY_REPORTS`) |
| **Citizen** | `Interface/Citizen/civitrack_d_tails_du_signalement_citoyen.html` | 584 KB | `aside` + `header` + `main` | 1 | 1 | Replaced by generic `CitizenReportDetailView.fxml` (`CITIZEN_REPORT_DETAIL`) |
| **Agent** | `Interface/Agent/civitrack_tableau_de_bord_agent.html` | 534 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `AgentDashboardView.fxml` (`AGENT_DASHBOARD`) |
| **Agent** | `Interface/Agent/civitrack_signalements_du_service_agent.html` | 520 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `ServiceReportsView.fxml` (`SERVICE_REPORTS`) |
| **Agent** | *(No dedicated Stitch HTML file)* | — | — | — | — | `InterventionsView.fxml` (`INTERVENTIONS`) — sidebar links to Interventions; covered partially in `Agent Dashboard` ("Mes interventions") & `Intervention Detail` |
| **Agent** | `Interface/Agent/civitrack_d_tails_de_l_intervention_agent.html` | 556 KB | `aside` + `header` + `main` | 1 | 3 | Replaced by generic `InterventionDetailView.fxml` (`INTERVENTION_DETAIL`) |
| **Agent** | `Interface/Agent/civitrack_statistiques_du_service_agent.html` | 530 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `ServiceStatsView.fxml` (`SERVICE_STATS`) |
| **Admin** | `Interface/Admin/civitrack_tableau_de_bord_administrateur_d1.html` | 525 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `AdminDashboardView.fxml` (`ADMIN_DASHBOARD`) |
| **Admin** | `Interface/Admin/civitrack_tous_les_signalements_d2.html` | 556 KB | `aside` + `header` + `main` | 1 | 2 | Replaced by generic `AllReportsView.fxml` (`ALL_REPORTS`) |
| **Admin** | `Interface/Admin/civitrack_affectations_d4.html` | 538 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `AssignmentsView.fxml` (`ASSIGNMENTS`) |
| **Admin** | `Interface/Admin/civitrack_contestations_d5.html` | 536 KB | `aside` + `header` + `main` | 1 | 4 | Replaced by generic `ContestationsView.fxml` (`CONTESTATIONS`) |
| **Admin** | `Interface/Admin/civitrack_services_d6.html` | 539 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `ServicesManagementView.fxml` (`SERVICES_MGMT`) |
| **Admin** | `Interface/Admin/civitrack_agents_d7.html` | 529 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `AgentsManagementView.fxml` (`AGENTS_MGMT`) |
| **Admin** | `Interface/Admin/geographic_zones_management_d8.html` | 532 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `ZonesManagementView.fxml` (`ZONES_MGMT`) |
| **Admin** | `Interface/Admin/global_statistics_d9.html` | 532 KB | `aside` + `header` + `main` | 1 | 0 | Replaced by generic `GlobalStatsView.fxml` (`GLOBAL_STATS`) |

---

## 4. Technical Inspection of the Stitch HTML/CSS/JS Artifacts

Inspecting the 25 recovered HTML files reveals critical details for the Hybrid JavaFX + `WebView` architecture:

1. **Duplicate Shell Chrome Inside Each Stitch HTML**:
   - `23` of the `25` HTML files contain their own `<aside>` navigation sidebar and `<header>` topbar alongside `<main>` (only `civitrack_connexion.html` and `civitrack_cr_er_un_signalement.html` have `aside=False`).
   - Because the Hybrid Architecture specifies a **Native JavaFX Desktop Shell** (sidebar + topbar + role-aware `Navigator` + `SessionContext`), embedding full Stitch HTML pages inside `WebView` without stripping/hiding the duplicate `<aside>` and `<header>` inside the `WebView` canvas would produce **double sidebars and double headers**.
   - Strategy needed for Phase 2–3: Keep the Native JavaFX Shell authoritative for window chrome, collapsible sidebar (`256px`/`72px`), `64px` topbar, breadcrumbs, notification bell, and profile menu (styled pixel-identically to `civitrack_structure_d_application_shell.html` and `CIVITRACK_DESIGN_SYSTEM.md`), while rendering each Stitch screen's `<main>` content (with all original Stitch `<style>`, Tailwind tokens, custom SVGs, and JS components preserved) inside `WebView`.
2. **External Runtime Dependencies in Stitch HTML**:
   - Every Stitch HTML file loads:
     - `https://cdn.tailwindcss.com?plugins=forms,container-queries` (Tailwind Play CDN script)
     - Google Fonts CSS: `Red Hat Display` (500, 600, 700), `Lato` (400, 700), `Red Hat Mono` (500, 700)
     - Google Fonts `Material Symbols Outlined` (`100..700, 0..1`)
   - **Risk in JavaFX `WebView`**: Relying solely on remote CDNs (`cdn.tailwindcss.com`, `fonts.googleapis.com`) causes unstyled flashes, broken icon ligatures (literal text like `hourglass_empty` or `engineering` showing instead of icons if fonts fail offline), and WebKit incompatibility with runtime Tailwind JIT. Local bundling of fonts, Material Symbols font/SVGs, and compiled/local CSS is essential.
3. **Auth-Gated Image URLs (`lh3.googleusercontent.com/aida/...`)**:
   - There are **21 image URLs** across 7 screens (`civitrack_carte_publique`, `civitrack_d_tails_du_signalement_public`, `civitrack_cr_er_un_signalement`, `civitrack_suivi_anonyme`, `civitrack_d_tails_du_signalement_citoyen`, `civitrack_d_tails_de_l_intervention_agent`, `civitrack_tous_les_signalements_d2`, `civitrack_contestations_d5`) pointing to `https://lh3.googleusercontent.com/aida/...`.
   - Verification via HTTP check showed `lh3.googleusercontent.com/aida/...` returns `302` redirect to `lh3.google.com/rd-aida/...` (gated / non-public image response when unauthenticated). In production/WebView, report & intervention images must be served from the CiviTrack backend (`PieceJointe` / `private-storage`) or bundled local assets, not external `lh3.googleusercontent.com` links.
4. **Embedded Inline Assets & Scripts**:
   - Each HTML file embeds inline base64 logo image(s) (`data:image/...`, `1–3` per file), custom inline `<style>` rules, and page-specific JavaScript (`custom_scripts=1` on 24 files) containing prototype demo data and client-side interactions (tabs, drawers, modals, pagination, search/filters).
5. **Known Design Audit Findings Already Recorded (`Interface/Audit/CIVITRACK_AUDIT_REGISTER.md`)**:
   - Findings `AD-01` through `AD-06` on `civitrack_tableau_de_bord_agent.html` remain **Open**:
     - `AD-01`: Simplified statuses (`Nouveau`, `En cours`, `Résolu`, `Rejeté`) vs. canonical backend enums (`EN_ATTENTE_VALIDATION`, `VALIDE`, `AFFECTE_AU_SERVICE_COMPETENT`, `INTERVENTION_PROGRAMMEE`, `EN_COURS_INTERVENTION`, `RESOLU`, `REJETE`, `DOUBLON`).
     - `AD-02`: Distinction between reports awaiting Admin validation and validated reports assigned to the Agent's service.
     - `AD-03` / `AD-04` / `AD-05`: Agent KPI scope, scheduled upcoming interventions display, and confirmed category-to-service mappings.
     - `AD-06`: Profile/notification menu keyboard focus and ARIA semantics.

---

## 5. Current JavaFX Implementation vs. Target Hybrid Architecture

| Layer / Aspect | Target Hybrid Architecture + Stitch Design | Current JavaFX Implementation | Gap |
|---|---|---|---|
| **Shell (`AppShell`)** | Native JavaFX shell matching `civitrack_structure_d_application_shell.html` (`256px`/`72px` collapsible sidebar, `64px` topbar, logo, notification badge/drawer, profile menu, `24px`/`20px`/`16px` responsive padding) | Static `240px` `VBox`, plain text brand, flat `Button` list, basic `HBox` topbar, no breakpoints or notification/profile popovers | **High** |
| **Fonts & Icons** | `Red Hat Display`, `Lato`, `Red Hat Mono`, `Material Symbols Outlined` bundled locally (`src/main/resources/fonts/`, `icons/`, `images/`) | `tokens.css` names fonts without font files (`src/main/resources/{fonts,icons,images}/` missing) | **High** |
| **Screen Rendering (24 Routes)** | Reusable `WebView` host rendering the original Stitch HTML/CSS/JS `<main>` layouts with live backend data | 24 generic native FXML files using `ListView<String>`, basic `TextField`/`TextArea`, and plain `Label`s | **Critical** |
| **WebView Engine & Bridge** | Controlled `WebEngine` loader + restricted, validated `CiviTrackBridge` (`JSObject`) dispatching async HTTP calls via `CiviTrackApiClient` | Only `PublicMapController` uses `WebView` (minimal inline Leaflet HTML, no markers, no JS-Java bridge, no lifecycle disposal) | **Critical** |
| **Data Binding & Live State** | Real DTOs from `CiviTrackApiClient` injected into Stitch HTML components; explicit loading/empty/error/forbidden states | Generic string formatting in `ListView<String>`; Stitch demo data not wired | **Critical** |
| **Agent `INTERVENTIONS` Route** | Sidebar & route entry `INTERVENTIONS` mapped cleanly (`InterventionsController`) | `Interface/Agent/` has 4 HTML files (no standalone `interventions.html`); Agent Dashboard contains the "Mes interventions" section | **Medium** |

---

## 6. Functional & Backend/API Contract Gaps (`CiviTrackHttpServer` vs. Stitch/Business Flows)

Comparing `CiviTrackHttpServer.java` and `CiviTrackApiClient.java` against `PLAN_FINALISATION_CIVITRACK_130c9384.md` and the Stitch interfaces reveals the following API gaps:

| Domain | Required Stitch / Business Action | Backend Status (`CiviTrackHttpServer.java`) | Gap |
|---|---|---|---|
| **Auth** | Server-side logout / token invalidation | Only client-side `SessionContext.clear()` exists | Missing `POST /api/auth/logout` |
| **Attachments (`PieceJointe`)** | Upload photos in Create Report Wizard & Intervention Detail (before/after); authorized photo preview/download | `PieceJointe.java` model exists; **no** upload/download route or storage service in `CiviTrackHttpServer.java` | Missing attachment upload/download routes & private storage wiring |
| **Public & Citizen Detail** | Full detail payload (comments list, confirmations count, attachments, interventions, contestations, zone/service names) | Only raw `Signalement` fields + `/api/signalements/historique` + `/api/interventions/signalement` | Missing aggregated detail DTO & GET comments/confirmations routes |
| **Create Report Wizard** | Dynamic versioned questionnaire from `/api/questionnaire/active` + map coordinate picker + photo staging + review step | `/api/questionnaire/active` exists, but `CreateReportWizardController` hardcodes 4 `ComboBox`es with no map picker or photos | Wizard UI & payload integration incomplete |
| **Citizen Actions** | Withdraw / edit own signalement (when allowed), link anonymous report | `lier-anonyme` exists; no withdraw/edit route | Missing citizen withdraw/edit endpoint |
| **Agent Stats & Scope** | Service-scoped KPIs & statistics (`ServiceStatsController`) | No `/api/agent/stats` endpoint | Missing `/api/agent/stats` route |
| **Admin Validation Queue** | Validate (final priority), **Reject** (mandatory motif), **Mark Duplicate** (original ID) | `/api/admin/valider` & `/api/admin/resoudre` exist; no reject or duplicate routes | Missing `POST /api/admin/rejeter` & `POST /api/admin/doublon` |
| **Admin CRUD** | Create/edit/toggle Agents, Zones, Services, Service Competencies & Zone Coverages | `GET /api/admin/agents`, `GET/POST /api/admin/services`, `GET /api/zones` only | Missing Agent CRUD, Zone CRUD, Service update/competencies |

---

## 7. Technical Risks

1. **JavaFX `WebView` (WebKit) Compatibility with Tailwind Play CDN**:
   - The 25 Stitch HTML files use `<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries">` and modern CSS utilities. Running Tailwind JIT at runtime inside JavaFX `WebView` depends on internet access and WebKit JS compatibility; pre-generating or bundling local compiled CSS + local fonts/icons guarantees deterministic, offline-safe rendering inside JavaFX `WebView`.
2. **JDK 27 + OpenJFX 26.0.2 + `jdk-jsobject` Execution Unverified in Container**:
   - `pom.xml` stages `jdk-jsobject` into `target/fx-upgrade` for OpenJFX `26.0.2` on JDK 27 (fixing the earlier Windows space-in-path issue). However, actual `mvn javafx:run` launch with `WebView` + `JSObject` JS-Java bridge and `mvn test` execution have not yet been verified on runtime output (container lacks JDK/Maven/MySQL).
3. **Stitch Audit Finding Alignment (`AD-01`..`AD-06`)**:
   - `CIVITRACK_AUDIT_REGISTER.md` explicitly records that the Stitch HTML screens simplify status badges to 4 labels (`Nouveau`, `En cours`, `Résolu`, `Rejeté`) rather than exposing the full domain state machine (`EN_ATTENTE_VALIDATION`, `VALIDE`, `AFFECTE_AU_SERVICE_COMPETENT`, `INTERVENTION_PROGRAMMEE`, `EN_COURS_INTERVENTION`, `RESOLU`, `REJETE`, `DOUBLON`). When wiring live backend data in Phase 4, status mapping must preserve canonical backend states without breaking Stitch badge styling.
4. **JS-Java Bridge Threading & Security**:
   - JavaScript calls into `JSObject` run on the JavaFX Application Thread and must never block on HTTP I/O, never accept arbitrary SQL/URLs, and never pass `codeSuivi` in URLs or expose `motDePasseHash`/`codeSuiviHash`/private filesystem paths.

---

## 8. Recommended Correction Plan (Phase 1 → Phase 5)

- **Phase 1 — Hybrid Web Assets & Bundling (`src/main/resources/`)**:
  - Bundle `Red Hat Display`, `Lato`, `Red Hat Mono`, `Material Symbols Outlined`, Leaflet CSS/JS, and official logo/SVG assets locally so `WebView` and the JavaFX shell work cleanly offline.
  - Package the recovered Stitch HTML/CSS/JS views under `src/main/resources/web/` (preserving `Interface/` untouched as the reference archive) and add `.gitignore`.
- **Phase 2 — Native JavaFX Desktop Shell (`AppShell.fxml` + `AppShellController` + `tokens.css`/`civitrack.css`)**:
  - Upgrade the native JavaFX shell to match `civitrack_structure_d_application_shell.html` and `CIVITRACK_DESIGN_SYSTEM.md` (`256px`/`72px` collapsible sidebar, `64px` topbar, breadcrumbs, notification indicator/popover, profile menu, role-scoped navigation, responsive window margins).
- **Phase 3 — Hybrid `StitchWebViewHost` & Secure `CiviTrackBridge`**:
  - Create a reusable `StitchWebViewHost` controller/component with `WebEngine` lifecycle cleanup, loading/error fallback states, and a strictly whitelisted `CiviTrackBridge` (`JSObject`) forwarding validated actions asynchronously to `CiviTrackApiClient` and returning sanitized DTO JSON on `Platform.runLater`.
- **Phase 4 — Screen-by-Screen Fidelity Restoration & API Completion**:
  - Connect all 24 routes (`Public` → `Shared` → `Citizen` → `Agent` → `Admin`) to their exact Stitch HTML layouts inside `WebView` with live backend data, replacing external `lh3.googleusercontent.com` placeholders with backend/local assets and implementing missing backend endpoints (`logout`, `rejeter`, `doublon`, `agent/stats`, attachments, aggregated detail DTO, admin CRUD).
- **Phase 5 — Build, Tests & Visual Verification**:
  - Run `mvn clean test`, verify `mvn javafx:run` on JDK 27 with `WebView` + `JSObject`, verify MySQL 8.4 DDL & integrity tests, and visually validate every screen against the `Interface/` Stitch reference.

---

## 9. Hybrid Architecture & Fidelity Recovery Implementation Status

The correction plan (`Phase 1` → `Phase 4`) has now been implemented while keeping `/Interface/` untouched as the reference archive:

1. **Bundled Offline-Safe Stitch Assets (`src/main/resources/`)**:
   - Bundled local fonts (`Lato`, `Red Hat Display`, `Red Hat Mono`, `Material Symbols Outlined`), logo (`images/civitrack-logo.png`), local compiled Tailwind CSS (`web/css/stitch-tailwind.css`), font declarations (`web/css/stitch-fonts.css`), shell chrome overrides (`web/css/stitch-shell-override.css`), SVG photo placeholders (`web/images/placeholder-road.svg`, `placeholder-after.svg`), and all 25 Stitch HTML pages under `src/main/resources/web/pages/`.
2. **Native JavaFX Desktop Shell & Hybrid WebView Host**:
   - Upgraded `AppShell.fxml`, `AppShellController.java`, `tokens.css`, `civitrack.css`, and `CiviTrackApplication.java` to match the Stitch shell (`256px`/`72px` collapsible sidebar, `64px` topbar, role-guarded navigation, unread notifications badge, profile access).
   - Added `StitchWebViewHost.java`, `StitchRouteMapper.java`, and `CiviTrackBridge.java` (`window.civitrackHost`) delegating asynchronously to `CiviTrackApiClient` without exposing tokens, JDBC/DAOs, or `codeSuivi` in URLs.
3. **Backend API & Live Connector Coverage (`CiviTrackHttpServer.java` + `civitrack-live-connector.js`)**:
   - Added missing backend routes (`/api/auth/logout`, `/api/signalements/detail`, `/api/agent/stats`, `/api/admin/rejeter`, `/api/admin/doublon`, service updates/competences/zones, agent creation/toggling, zone creation).
   - Wired `civitrack-bridge-client.js` and `civitrack-live-connector.js` across all 24 active routes (`Public`, `Citizen`, `Shared`, `Agent`, `Admin`) using live backend API payloads and canonical domain enums.
4. **Build Configuration & Unit Tests (Pending Local Windows Execution)**:
   - Updated `pom.xml` `--upgrade-module-path` to point directly to `${settings.localRepository}/org/openjfx/jdk-jsobject/${javafx.version}/jdk-jsobject-${javafx.version}-${javafx.platform}.jar` (eliminating `Module jdk.jsobject not found` on JDK 27 and avoiding space-in-path splitting under `Test Project`).
   - Added `StitchRouteMapperTest.java` and `SignalementServiceWorkflowTest.java` alongside the 4 existing JUnit 5 suites (`mvn clean test`, `mvn exec:java`, and `mvn javafx:run` must be run locally on Windows with JDK 27, Maven 3.9+, and MySQL 8.4).

