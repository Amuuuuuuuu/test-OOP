# CiviTrack — SVG Icon Integration Audit & Architecture Plan

## 1. Phase 1 — Icon Library Inspection & Inventory

- **Discovered Directory**: `src/main/resources/Icon/` (note: located under `Icon/` rather than `icons/`; all 134 SVG files were preserved untouched).
- **Anomaly Found & Fixed During Inspection**:
  - `src/main/resources/Icon/fxml/` contained 25 `.fxml` files that had been accidentally moved out of `src/main/resources/fxml/`, leaving `/fxml/shared/AppShell.fxml` missing at runtime. Those 25 `.fxml` files were restored to `src/main/resources/fxml/`.
- **Available SVG Count**: **134** unique `.svg` files (0 duplicate SVG files, 0 missing/corrupted files).
- **SVG Structure Consistency**:
  - Every file uses `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#142D4E">` with exactly **one** `<path d="..."/>` element.
  - No `<g>`, `<circle>`, `<rect>`, `<polygon>`, `<polyline>`, `<line>`, or external `xlink:href` references exist in any of the 134 files.

### 1.1 Complete Inventory by Category (134 Icons)

| Category | Count | SVG Filenames (`src/main/resources/Icon/*.svg`) |
|---|---:|---|
| **Navigation & Shell** | 12 | `arrow_back.svg`, `arrow_forward.svg`, `chevron_left.svg`, `chevron_right.svg`, `close.svg`, `dashboard.svg`, `expand_more.svg`, `menu.svg`, `menu_open.svg`, `open_in_new.svg`, `view_quilt.svg`, `view_sidebar.svg` |
| **Actions, Forms & Editing** | 21 | `add.svg`, `add_circle.svg`, `add_task.svg`, `archive.svg`, `check.svg`, `check_small.svg`, `content_copy.svg`, `delete_outline.svg`, `done.svg`, `done_all.svg`, `download.svg`, `edit.svg`, `filter_alt_off.svg`, `filter_list.svg`, `refresh.svg`, `remove.svg`, `restart_alt.svg`, `save.svg`, `swap_horiz.svg`, `tune.svg`, `undo.svg` |
| **Search & Views** | 6 | `center_focus_strong.svg`, `find_in_page.svg`, `search.svg`, `search_off.svg`, `table_rows.svg`, `visibility.svg`, `zoom_in.svg` *(7 total with zoom_in)* |
| **Status, Alerts & Security** | 20 | `block.svg`, `cancel.svg`, `check_circle.svg`, `cloud_off.svg`, `error.svg`, `error_outline.svg`, `fiber_new.svg`, `flag.svg`, `info.svg`, `key.svg`, `lock.svg`, `lock_reset.svg`, `pause_circle.svg`, `priority_high.svg`, `progress_activity.svg`, `radio_button_unchecked.svg`, `report_problem.svg`, `security.svg`, `task_alt.svg`, `verified_user.svg`, `warning.svg` *(21 total)* |
| **Maps, Zones & Civic Infrastructure** | 13 | `add_location_alt.svg`, `apartment.svg`, `edit_location_alt.svg`, `edit_road.svg`, `hub.svg`, `location_city.svg`, `location_off.svg`, `location_on.svg`, `map.svg`, `my_location.svg`, `park.svg`, `pentagon.svg`, `place.svg`, `polyline.svg` *(14 total)* |
| **Reports, Workflows & Contestations** | 17 | `assignment.svg`, `assignment_ind.svg`, `assignment_late.svg`, `assignment_turned_in.svg`, `category.svg`, `description.svg`, `drafts.svg`, `fact_check.svg`, `gavel.svg`, `inbox.svg`, `list_alt.svg`, `quiz.svg`, `rate_review.svg`, `rule.svg`, `science.svg`, `summarize.svg` *(16 total)* |
| **Users, Agents & Services** | 10 | `accessibility_new.svg`, `account_circle.svg`, `add_business.svg`, `admin_panel_settings.svg`, `badge.svg`, `engineering.svg`, `folder_shared.svg`, `group.svg`, `logout.svg`, `person.svg`, `person_add.svg`, `settings.svg` *(12 total)* |
| **Notifications & Communication** | 7 | `mark_email_unread.svg`, `notifications.svg`, `notifications_active.svg`, `notifications_off.svg`, `schedule_send.svg`, `send.svg` *(6 total)* |
| **Time & Scheduling** | 6 | `calendar_today.svg`, `event.svg`, `event_available.svg`, `event_busy.svg`, `history.svg`, `hourglass_empty.svg`, `hourglass_top.svg`, `schedule.svg` *(8 total)* |
| **Analytics & Charts** | 4 | `analytics.svg`, `bar_chart.svg`, `donut_small.svg`, `query_stats.svg` |
| **Media, Files & Devices** | 13 | `add_a_photo.svg`, `add_photo_alternate.svg`, `attach_file.svg`, `broken_image.svg`, `cloud_upload.svg`, `desktop_windows.svg`, `image_not_supported.svg`, `lightbulb.svg`, `photo_camera.svg`, `photo_library.svg`, `smartphone.svg`, `tablet_mac.svg`, `upload_file.svg` |

*(Verified sum: 12 + 21 + 7 + 21 + 14 + 16 + 12 + 6 + 8 + 4 + 13 = **134** SVG icons.)*

---

## 2. Existing Icon Usage & Missing References Discovered

### 2.1 Native JavaFX Shell (`AppShell.fxml`, `AppShellController.java`, `Route.java`)
- **Before Integration**:
  - `AppShell.fxml` and `AppShellController.java` relied on `Label` nodes with CSS `.material-icon` rendering `MaterialSymbolsOutlined.ttf` ligature text (`menu_open`, `chevron_right`, `notifications`, `r.getMaterialIcon()`), instead of loading the 134 SVG assets.
  - `StitchWebViewHost.java` error/retry overlays lacked icons.
  - **4 Missing SVG References in `Route.java`**:
    - `LOGIN`: `"login"` (no `login.svg` in `Icon/`) -> mapped to `lock.svg`.
    - `INTERVENTION_DETAIL`: `"build_circle"` (no `build_circle.svg` in `Icon/`) -> mapped to `engineering.svg`.
    - `SERVICES_MGMT`: `"miscellaneous_services"` (no `miscellaneous_services.svg` in `Icon/`) -> mapped to `settings.svg`.
    - `GLOBAL_STATS`: `"insights"` (no `insights.svg` in `Icon/`) -> mapped to `analytics.svg`.

### 2.2 Hybrid WebView Screens (`src/main/resources/web/pages/**` & `civitrack-live-connector.js`)
- Across all 25 Stitch HTML files and `civitrack-live-connector.js`, 136 distinct icon ligature names appeared inside `<span class="material-symbols-outlined">...</span>`:
  - **134** match `src/main/resources/Icon/*.svg` verbatim.
  - **2** had no direct SVG file (`construction` in `civitrack_interventions_agent.html:94`, `thumb_up` in `civitrack-live-connector.js:917`), mapped cleanly to `engineering.svg` and `task_alt.svg`.

---

## 3. Phase 2 — JavaFX SVG Compatibility Analysis

- **Stack (`pom.xml`)**: Java 27, OpenJFX `26.0.2` (`javafx-controls`, `javafx-fxml`, `javafx-web`).
- **Why `Image` / `ImageView` Cannot Be Used**:
  - Standard JavaFX `javafx.scene.image.Image` only supports raster formats (`PNG`, `JPEG`, `GIF`, `BMP`), not `SVG`.
- **Why No External Dependency Was Added**:
  - Inspecting all 134 `.svg` assets confirmed every file contains a single `<path d="..."/>` inside `viewBox="0 0 24 24"`.
  - JavaFX natively provides `javafx.scene.shape.SVGPath`, which parses standard SVG path commands without adding third-party JARs (such as Apache Batik or JSVG) and avoids JDK 27 JPMS/module-path complications.
- **Why Hardcoded `fill="#142D4E"` Matters (Color & Aspect Ratio Preservation)**:
  - All 134 `.svg` files declare `fill="#142D4E"` on the root `<svg>` element. Loading them directly as static images would render dark navy icons invisible on `#142D4E` sidebars or `#2878C8` primary buttons.
  - Furthermore, calling `Region.setShape(svgPath)` with `scaleShape=true` distorts non-square glyphs (e.g., `remove`, `chevron_right`, `menu`).
  - **Chosen JavaFX Rendering Pattern (`IconManager`)**:
    1. Parse the `<path d="...">` attribute from `/Icon/<name>.svg` at runtime via `Class.getResourceAsStream(...)` (cached in `ConcurrentHashMap`).
    2. Place the `SVGPath` alongside a transparent `24x24` `Rectangle` inside a `Group`, scaled uniformly by `size / 24.0`, and hosted inside a `StackPane` sized to `(size, size)`. This preserves exact `24x24` viewBox proportions and optical padding.
    3. Style `.svg-icon-path` via JavaFX CSS (`-fx-fill`) so default, hover, active, disabled, warning, and error states update dynamically without altering any original `.svg` file.
  - **Chosen Hybrid WebView Rendering Pattern (`CiviTrackBridge` + `civitrack-bridge-client.js`)**:
    - `CiviTrackBridge.getIconPathsJson(...)` serves cached `<path d="...">` strings from `IconManager` to `civitrack-bridge-client.js`, which hydrates `<span class="material-symbols-outlined">` elements (initial load + `MutationObserver` for dynamic renders) into `<svg class="ct-svg-icon" viewBox="0 0 24 24" fill="currentColor"><path d="..."/></svg>`. Icons automatically inherit Tailwind sizes (`1em`) and state colors (`text-white`, `text-slate-500`, `hover:*`, `disabled:*`).

---

## 4. Proposed & Implemented Mapping (UI Components -> Official SVGs)

| Component / Screen Scope | UI Element / State | Official SVG Asset (`src/main/resources/Icon/`) |
|---|---|---|
| **Shell Sidebar** | Collapse / Expand toggle | `menu_open.svg` (expanded) / `menu.svg` (collapsed) |
| **Shell Navigation (`Route`)** | Public Map, New Report, Anonymous Track, Register | `map.svg`, `add_circle.svg`, `search.svg`, `person_add.svg` |
| **Shell Navigation (`Route`)** | Citizen Dashboard, My Reports, Citizen Detail | `dashboard.svg`, `assignment.svg`, `fact_check.svg` |
| **Shell Navigation (`Route`)** | Agent Dashboard, Service Reports, Interventions, Intervention Detail, Service Stats | `dashboard.svg`, `inbox.svg`, `engineering.svg`, `engineering.svg`, `bar_chart.svg` |
| **Shell Navigation (`Route`)** | Admin Dashboard, All Reports, Assignments, Contestations, Services, Agents, Zones, Global Stats | `dashboard.svg`, `list_alt.svg`, `assignment_ind.svg`, `gavel.svg`, `settings.svg`, `badge.svg`, `location_on.svg`, `analytics.svg` |
| **Shell Navigation (`Route`)** | Shared Notifications, Profile, Login | `notifications.svg`, `person.svg`, `lock.svg` |
| **Shell Topbar** | Breadcrumb separators, Quick Report button | `chevron_right.svg`, `add_circle.svg` |
| **Shell Topbar** | Notification bell (idle vs unread > 0), Auth button (login vs logout) | `notifications.svg` / `notifications_active.svg`, `lock.svg` / `logout.svg` |
| **WebView Error / Warning Overlays** | Load error header, Retry button, Role guard warning alert | `error_outline.svg`, `refresh.svg`, `warning.svg` |
| **Public / Citizen / Agent / Admin WebView Screens** | All 24 screens (cards, filters, search, pagination, tables, modals, timelines, upload/download, empty/error states) | All 134 SVGs hydrated dynamically via `IconManager` -> `CiviTrackBridge` -> `civitrack-bridge-client.js` |

---

## 5. Final Integration & Verification Status *(Updated Post-Integration)*

### 5.1 Summary of Applied Changes
- **Icon Assets Preserved**: All **134** `.svg` files in `src/main/resources/Icon/` remain unmodified (`0` deleted, `0` added, `0` invalid SVGs). `src/main/resources/images/civitrack-logo.png` remains unchanged.
- **FXML Resource Recovery**: Restored all **25** `.fxml` files back to `src/main/resources/fxml/` and removed the misplaced `src/main/resources/Icon/fxml/` folder.
- **Centralized JavaFX Icon System**:
  - Added `src/main/java/tn/civitrack/presentation/components/IconManager.java` to parse `<path d="...">` from bundled SVGs via classpath resources, cache paths in memory, resolve aliases, and build aspect-ratio-safe `StackPane` + `SVGPath` vector nodes styled via CSS.
  - Updated `src/main/java/tn/civitrack/navigation/Route.java` (`LOGIN` -> `lock`, `INTERVENTION_DETAIL` -> `engineering`, `SERVICES_MGMT` -> `settings`, `GLOBAL_STATS` -> `analytics`, plus `getIconName()`).
  - Updated `src/main/resources/fxml/shared/AppShell.fxml`, `src/main/java/tn/civitrack/presentation/shared/AppShellController.java`, `src/main/resources/css/civitrack.css`, and `src/main/java/tn/civitrack/presentation/hybrid/StitchWebViewHost.java` to render official SVGs across sidebar collapse toggle, navigation items, breadcrumbs, topbar quick report, notifications (`notifications` / `notifications_active`), auth action (`lock` / `logout`), role-guard warning alert (`warning`), and WebView error/retry states (`error_outline`, `refresh`).
- **Hybrid WebView SVG Hydration**:
  - Added `CiviTrackBridge.getIconPathsJson(...)` in `src/main/java/tn/civitrack/presentation/hybrid/CiviTrackBridge.java`.
  - Updated `src/main/resources/web/css/stitch-fonts.css` and `src/main/resources/web/js/civitrack-bridge-client.js` to hydrate all `.material-symbols-outlined` spans (initial DOM + `MutationObserver` for dynamic JS renders) with `<svg class="ct-svg-icon" viewBox="0 0 24 24" fill="currentColor"><path d="..."/></svg>` backed by the 134 bundled SVGs.
  - Updated `src/main/resources/web/js/civitrack-live-connector.js` (`thumb_up` -> `task_alt`) and `src/main/resources/web/pages/agent/civitrack_interventions_agent.html` (`construction` -> `engineering`) so all icon references map directly to existing SVG files.
- **Tests Added**:
  - Added `src/test/java/tn/civitrack/IconManagerTest.java` verifying all 134 bundled SVGs, all `Route` icons, alias resolution, and `loadPathMap` behavior.

### 5.2 Verification Executed
- `node --check src/main/resources/web/js/civitrack-bridge-client.js` & `civitrack-live-connector.js`: passed (`0` syntax errors).
- Static resource & reference audit across `Icon/*.svg` (134), `fxml/**/*.fxml` (25), `web/pages/**/*.html` (26), `Route.java`, `AppShellController.java`, `StitchWebViewHost.java`, and `civitrack-live-connector.js`: **0 missing icon references**, **0 invalid SVGs**.
- **Pending Local Execution (Windows)**: Because JDK/Maven are not installed in this Linux workspace container, run `mvn clean test` and `mvn javafx:run` locally to execute the JUnit suite and visually confirm the running JavaFX + WebView application.

