---
name: "CiviTrack Design System"
description: "A unified, accessible civic-technology design system for CiviTrack across Citizen, Agent, and Administrator interfaces, engineered for web and JavaFX."
---

## Overview

CiviTrack is a modern civic technology platform for reporting, tracking, and managing urban problems. Its visual identity balances **modern smart-city technology** with a **trustworthy public-service presence**, prioritizing **accessibility, clarity, and operational efficiency** without feeling either overly futuristic or rigidly bureaucratic.

- **Unified Multi-Role Identity:** Citizen, Agent, and Administrator interfaces share the exact same color tokens, typographic hierarchy, component anatomy, and interaction states. Role differences appear only in navigation density and data scope—never in visual language.
- **Design Style:** **Corporate / Modern Civic** — clean `#F4F7FA` canvas grounds, crisp `#FFFFFF` elevated surfaces, authoritative `#142D4E` navy anchors, and high-legibility `#2878C8` interactive blue paired with `#20A69A` civic teal accents.
- **JavaFX Implementation Feasibility:** Every token—flat hex colors, 1px solid borders, simple linear drop shadows, 4px/8px spacing increments, and standard border radii—maps directly to JavaFX CSS (`-fx-background-color`, `-fx-border-color`, `-fx-background-radius`, `DropShadow`) without complex backdrop blurs or unsupported CSS filters.

## Colors

The palette anchors on CiviTrack's five core brand colors (`primary-navy`, `primary-blue`, `secondary-teal`, `main-background`, `surface`), extended with accessible tonal spreads, interaction states, focus rings, and distinct semantic status tokens.

- **Brand Anchors:** `#142D4E` (`primary-navy`) anchors navigation chrome, primary headings, and structural authority; `#2878C8` (`primary-blue`) drives primary interactive actions and focus indicators; `#20A69A` (`secondary-teal`) highlights civic resolution, map accents, and secondary highlights.
- **Surfaces & Grounds:** `#F4F7FA` (`main-background`) provides a calm, glare-free canvas behind `#FFFFFF` (`surface`) cards and panels.
- **Text & Borders:** Primary text uses `#0F172A` / `#142D4E` (>12:1 contrast on white and `#F4F7FA`), secondary text uses `#475569` (>6.9:1 on `#F4F7FA`), and muted captions on white use `#64748B` (4.6:1 on `#FFFFFF`; use `#475569` on `#F4F7FA` to stay ≥4.5:1). Text links and section eyebrows on light surfaces use `#1E62A8` (`primary-hover`, >5.7:1) rather than `#2878C8` (4.24:1 on `#F4F7FA`). Dividers use `#E2E8F0` and input borders use `#CBD5E1`.
- **Interaction & Focus:** Hover states darken interactive fills (`#1E62A8` for primary blue, `#EBF1FF` for ghost/nav hover); active/pressed states deepen to `#164B82`; keyboard focus uses a visible `2px` `#2878C8` ring with a `2px` `#FFFFFF` offset (`focus-visible:ring-2` on web, `-fx-focus-color` + `-fx-border-color` in JavaFX).
- **Status Colors (Never Color Alone):** `Nouveau` (`#4338CA` on `#EEF2FF`), `En cours` (`#B45309` on `#FEF3C7`), `Résolu` (`#15803D` on `#DCFCE7`), and `Rejeté` (`#B91C1C` on `#FEE2E2`) are strictly reserved for report lifecycle states, never confused with brand blue or teal, and **must always pair color with a distinct icon (`fiber_new`, `schedule`, `check_circle`, `cancel`) and text label**.

```yaml
colors:
  primary-navy: "#142D4E"
  primary-blue: "#2878C8"
  secondary-teal: "#20A69A"
  main-background: "#F4F7FA"
  surface: "#FFFFFF"
  primary-hover: "#1E62A8"
  primary-active: "#164B82"
  teal-dark: "#006A62"
  teal-soft: "#E6F7F5"
  nav-hover: "#1D3C66"
  nav-active: "#2878C8"
  focus-ring: "#2878C8"
  border-subtle: "#E2E8F0"
  border-default: "#CBD5E1"
  border-strong: "#94A3B8"
  status-new: "#4338CA"
  status-new-bg: "#EEF2FF"
  status-new-border: "#C7D2FE"
  status-in-progress: "#B45309"
  status-in-progress-bg: "#FEF3C7"
  status-in-progress-border: "#FDE68A"
  status-resolved: "#15803D"
  status-resolved-bg: "#DCFCE7"
  status-resolved-border: "#BBF7D0"
  status-rejected: "#B91C1C"
  status-rejected-bg: "#FEE2E2"
  status-rejected-border: "#FECACA"
  light:
    primary: "#2878C8"
    on-primary: "#FFFFFF"
    primary-container: "#EAF1FF"
    on-primary-container: "#142D4E"
    secondary: "#142D4E"
    on-secondary: "#FFFFFF"
    secondary-container: "#EBF1FF"
    on-secondary-container: "#142D4E"
    tertiary: "#006A62"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#E6F7F5"
    on-tertiary-container: "#00201D"
    background: "#F4F7FA"
    on-background: "#0F172A"
    surface: "#FFFFFF"
    on-surface: "#0F172A"
    surface-variant: "#F8FAFC"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#CBD5E1"
    success: "#15803D"
    on-success: "#FFFFFF"
    success-container: "#DCFCE7"
    on-success-container: "#14532D"
    warning: "#B45309"
    on-warning: "#FFFFFF"
    warning-container: "#FEF3C7"
    on-warning-container: "#78350F"
    error: "#B91C1C"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    info: "#0369A1"
    on-info: "#FFFFFF"
    info-container: "#E0F2FE"
    on-info-container: "#0C4A6E"
```

## Typography

CiviTrack uses a three-role sans-serif & monospace system engineered for instant scannability across desktop dashboards, tablet field tools, and mobile citizen reporting:

- **Display & Section Headings (`Red Hat Display`):** Geometric clarity with crisp, authoritative proportions for Display / Page Titles and Section Headings.
- **UI & Body (`Lato`):** Warm humanist proportions with open counters for Card Titles, Body Text, Form Labels, and Captions, ensuring effortless legibility at small sizes.
- **Numeric Statistics (`Red Hat Mono`):** Fixed-width tabular numerals (`tabular-nums`) for KPI counters, report IDs, coordinates, and timestamps so columns and stat cards align cleanly.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  page-title:
    fontFamily: "Red Hat Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  section-heading:
    fontFamily: "Red Hat Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  card-title:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.2px
  caption:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  stat-lg:
    fontFamily: "Red Hat Mono"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  stat-md:
    fontFamily: "Red Hat Mono"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.25px
```

## Layout & Spacing

CiviTrack follows a strict **4px / 8px spatial rhythm** across all viewports. Internal component padding (`4px–16px`) is kept distinct from structural layout gaps (`24px–32px`) to maintain clear visual grouping.

- **Desktop (`>= 1024px`):** 12-column fluid grid inside a `1440px` max container, `24px` outer page margins, `24px` grid gutters, persistent collapsible sidebar (`256px` expanded / `72px` collapsed), and `64px` topbar.
- **Tablet (`768px – 1023px`):** 8-column fluid grid, `20px` page margins, `16px` gutters, collapsed icon-rail sidebar (`72px`) or slide-over drawer.
- **Mobile (`< 768px`):** 4-column fluid grid, `16px` page margins, `12px` gutters, bottom navigation or topbar drawer, stacked single-column cards and forms, and horizontal-scroll or card-list transformation for data tables.
- **Card Padding & Gaps:** Standard cards use `20px–24px` internal padding (`16px` on mobile) with `12px–16px` internal element gaps.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  section: 48px
  page-desktop: 24px
  page-tablet: 20px
  page-mobile: 16px
```

## Elevation & Depth

Hierarchy is established primarily through **tonal contrast** (`#F4F7FA` canvas vs. `#FFFFFF` surface) and **crisp 1px borders** (`#E2E8F0`), supported by restrained, JavaFX-compatible ambient shadows:

- **Level 0 (Canvas):** `#F4F7FA` ground, no shadow.
- **Level 1 (Cards & Panels):** `#FFFFFF` surface, `1px solid #E2E8F0`, subtle shadow `0 1px 3px rgba(20, 45, 78, 0.06)`.
- **Level 2 (Interactive Hover / Map Popups / Dropdowns):** `#FFFFFF` surface, `1px solid #CBD5E1`, medium shadow `0 6px 16px rgba(20, 45, 78, 0.10)`.
- **Level 3 (Modals & Confirmation Dialogs):** `#FFFFFF` surface, `1px solid #E2E8F0`, deep shadow `0 16px 32px rgba(20, 45, 78, 0.16)` over a `rgba(20, 45, 78, 0.45)` scrim.

## Shapes

Corner radii are disciplined and functional—soft enough to feel human-centered, structured enough for civic professionalism:

- **Inputs, Buttons, Checkboxes (`8px` / `4px`):** `8px` (`DEFAULT`) for buttons and form inputs; `4px` (`sm`) for checkboxes and compact badges.
- **Cards, Map Popups, Modals (`12px` / `16px`):** `12px` (`md`) for standard cards and dialogs; `16px` (`lg`) for featured containers and file dropzones.
- **Pills & Avatars (`9999px`):** `full` for status badges, notification dots, filter chips, and circular map markers.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, predictable, and never decorative. Interactive controls respond immediately (`120ms`), while drawers, modals, and map popups enter with a smooth deceleration curve (`200ms`). All animations respect `prefers-reduced-motion` and translate easily to JavaFX `Timeline` / `FadeTransition`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Clear, factual, reassuring, and civic-minded. Avoid bureaucratic jargon ("Veuillez procéder à l'enregistrement") and overly casual slang.
- **Capitalisation:** Sentence case for headings, buttons, form labels, and table headers. Reserve uppercase micro-labels (`11px–12px`) strictly for category eyebrows or status tags when paired with high contrast.
- **Action Labels:** Use specific verb-object phrases ("Signaler un problème", "Confirmer le rejet", "Exporter le rapport") instead of vague "OK" or "Valider".
- **Status Terminology:** Use the four canonical lifecycle labels consistently across Citizen, Agent, and Admin views: `Nouveau`, `En cours`, `Résolu`, `Rejeté`.
- **Numbers & Dates:** Format numeric statistics with `Red Hat Mono` (`tabular-nums`), dates in clear `DD MMM YYYY` or `DD/MM/YYYY` format, and relative times concisely ("Il y a 2 h").

## JavaFX Implementation & Token Mapping

To keep CiviTrack consistent across web references and JavaFX desktop/tablet clients, every design token maps to an explicit JavaFX CSS property or JavaFX node effect. **Avoid** unsupported web-only features (`backdrop-filter`, CSS Grid `subgrid`, multi-layered `box-shadow`, `transition-all`, `:focus-visible`, and CSS `gap` on non-Flex/older JavaFX containers).

| Concept | Web / Tailwind Token | JavaFX Equivalent |
| :--- | :--- | :--- |
| **Background / Surface** | `bg-main-background` (`#F4F7FA`), `bg-surface` (`#FFFFFF`) | `-fx-background-color: #F4F7FA;` / `-fx-background-color: #FFFFFF;` |
| **Corner Radius** | `rounded-DEFAULT` (`8px`), `rounded-md` (`12px`), `rounded-full` (`9999px`) | `-fx-background-radius: 8px;` `-fx-border-radius: 8px;` (or `12px`, `999px`) |
| **Borders & Dividers** | `border border-border-default` (`1px solid #CBD5E1`) | `-fx-border-color: #CBD5E1; -fx-border-width: 1px;` |
| **Spacing & Padding** | `p-2xl` (`24px`), `gap-lg` (`16px`) | `-fx-padding: 24px;` and `VBox`/`HBox` `spacing="16"` |
| **Elevation Level 1 (Card)** | `0 1px 3px rgba(20, 45, 78, 0.06)` | `new DropShadow(BlurType.GAUSSIAN, Color.rgb(20, 45, 78, 0.06), 3, 0, 0, 1)` |
| **Elevation Level 2 (Popup)** | `0 6px 16px rgba(20, 45, 78, 0.10)` | `new DropShadow(BlurType.GAUSSIAN, Color.rgb(20, 45, 78, 0.10), 16, 0, 0, 6)` |
| **Elevation Level 3 (Modal)** | `0 16px 32px rgba(20, 45, 78, 0.16)` | `new DropShadow(BlurType.GAUSSIAN, Color.rgb(20, 45, 78, 0.16), 32, 0, 0, 16)` |
| **Keyboard Focus (Zero-Shift)** | `focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2` (`#2878C8`) | `:focused { -fx-border-color: #2878C8; -fx-border-width: 1px; -fx-border-insets: -1px; -fx-effect: dropshadow(gaussian, rgba(40,120,200,0.35), 6, 0.2, 0, 0); }` |
| **Motion / Transitions** | `duration-state-change` (`120ms`), `duration-surface-enter` (`200ms`) | `FadeTransition` / `TranslateTransition` (`Duration.millis(120)` / `200`, `Interpolator.EASE_OUT`) |
| **Navigation & Tabs** | Collapsible `<aside>` (`256px` / `72px`), `<div role="tablist">` | `VBox` sidebar toggling `prefWidth` (`256` / `72`), `TabPane` styled with `-fx-border-color: transparent transparent #2878C8 transparent` |

### Component Dimensions & Minimum Sizes

- **Touch & Click Targets:** Minimum `44×44px` interactive hit area on mobile; `40px` standard height (`min-height: 40px`) for desktop buttons, text inputs, selects, and search fields; `36×36px` (`min-width: 36px`) for compact icon buttons and pagination controls.
- **Navigation Shell:** Expanded sidebar `256px` width (`72px` collapsed icon rail); nav item height `40px` with `20px` icon and `12px` icon-to-label gap; Topbar `64px` height (`min-height: 64px`) with `36×36px` user avatar.
- **Form Controls:** Checkbox & Radio visual box `18×18px` inside a `44×44px` hit target; Toggle switch `44×24px` track with `20×20px` thumb; Textarea `min-height: 80px`; File dropzone `min-height: 120px`.
- **Containers & Overlays:** Standard & Statistic cards `min-width: 260px`, `20–24px` padding (`16px` on mobile); Confirmation dialogs `max-width: 480px` (`alert`) / `560px` (`standard`); Toasts `min-width: 280px`, `max-width: 420px`; Tooltips `max-width: 240px`.
- **Map Elements:** Standard marker `36×36px`, Selected marker `40×40px`, Cluster marker `36×36px`, Map popup card `288px` width (`max-width: 320px`).

### Keyboard Navigation & Zero-Shift Focus

- **Tab Order & Keys:** `Tab` / `Shift+Tab` move linearly across interactive controls; `Enter` / `Space` activate buttons, toggles, checkboxes, and sidebar links; `ArrowLeft` / `ArrowRight` switch horizontal tabs and radio options; `ArrowUp` / `ArrowDown` navigate dropdown menus and table rows; `Escape` closes modals, profile menus, and tooltips, returning focus to the trigger.
- **Zero-Shift Focus Rule:** Never alter `border-width` or padding on `:focus` / `:focused` (changing `1px` to `2px` shifts adjacent layout). On web, use `outline` or `box-shadow` (`focus-visible:ring-2`). In JavaFX, keep `-fx-border-width: 1px` constant and apply `-fx-border-insets: -1px` plus an outer `dropshadow`.

### Reduced-Motion Behavior (Web vs. JavaFX)

- **Web (`prefers-reduced-motion`):** Wrap transitions in `@media (prefers-reduced-motion: reduce)` to set `transition-duration: 0.01ms` and replace spinner rotation with static status text.
- **JavaFX (`AccessibilityPreferences`):** JavaFX CSS does not evaluate `@media (prefers-reduced-motion)`. Expose an application-level `BooleanProperty reducedMotion` in `AccessibilityPreferences`; when `true`, set `FadeTransition` / `TranslateTransition` durations to `Duration.ZERO` and jump directly to final `opacity` / `translateX` values.

### Role-Aware & Responsive Rules (Citizen, Agent, Administrator)

- **Shared Language, Scoped Density:** Citizen, Agent, and Administrator interfaces share identical tokens, typography, and component anatomy. Roles differ only in sidebar item sets (e.g., Citizen: *Mes signalements*, *Signaler*; Agent: *File d'intervention*, *Carte terrain*; Admin: *Supervision*, *Équipes*, *Catégories*).
- **Responsive Adaptation:** On Desktop (`>= 1024px`), sidebar is persistent (`256px` / `72px`) and forms use 2–3 columns. On Tablet (`768px–1023px`), sidebar defaults to the `72px` icon rail and tables allow horizontal scroll. On Mobile (`< 768px`), sidebar becomes a slide-over drawer or bottom bar, topbar search collapses to an icon trigger, forms stack to 1 column, and tables convert to report list cards.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-status-new`, `badge-status-in-progress`, `badge-status-resolved`, `badge-status-rejected`, `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-primary-disabled`, `button-primary-loading`, `button-secondary`, `button-tertiary`, `button-destructive`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-statistic`, `card-action`, `card-interactive`
- **Checkbox** → `@components/checkbox.html` — `checkbox-group`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-text-error`, `input-field-text-disabled`, `input-field-search`, `input-field-password`
- **Loading** → `@components/loading.html` — `loading-circular`, `empty-state`, `notification-item`
- **Map Marker** → `@components/map-marker.html` — `map-filters`, `map-marker-default`, `map-marker-selected`, `map-popup`
- **Map Popup** → `@components/map-popup.html` — `map-popup-default`, `map-popup-selected`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`
- **Notification** → `@components/notification.html` — `notification-bell`, `notification-panel`, `notification-empty`
- **Pagination** → `@components/pagination.html` — `pagination-default`, `pagination-compact`
- **Radio** → `@components/radio.html` — `radio-standard`
- **Select** → `@components/select.html` — `select-native`, `select-native-disabled`, `select-custom`
- **Sidebar** → `@components/sidebar.html` — `sidebar-expanded`, `sidebar-collapsed`
- **Table** → `@components/table.html` — `table-standard`
- **Tabs** → `@components/tabs.html` — `tabs-with-icon`
- **Toast** → `@components/toast.html` — `toast-success`, `toast-error`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-standard-on`, `toggle-standard-disabled`, `toggle-description`
- **Tooltip** → `@components/tooltip.html` — `tooltip-standard`, `tooltip-dismissible`
- **Topbar** → `@components/topbar.html` — `topbar-default`, `topbar-profile-menu`
