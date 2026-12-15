package tn.civitrack.navigation;

import java.util.List;

/**
 * Pure policy resolving whether the desktop shell renders in Public Layout
 * (Stitch public header inside WebView, no JavaFX sidebar or authenticated topbar)
 * or Authenticated Layout (JavaFX topbar + role-specific sidebar, inner web chrome hidden).
 */
public final class ShellLayoutPolicy {
    public enum ShellLayoutMode {
        PUBLIC,
        AUTHENTICATED
    }

    private ShellLayoutPolicy() {}

    public static ShellLayoutMode resolveLayoutMode(boolean authenticated, String role, Route route) {
        if (!authenticated || role == null || role.isBlank() || "VISITOR".equalsIgnoreCase(role)) {
            return ShellLayoutMode.PUBLIC;
        }
        if (route == Route.LOGIN || route == Route.REGISTER) {
            return ShellLayoutMode.PUBLIC;
        }
        return ShellLayoutMode.AUTHENTICATED;
    }

    public static List<Route> sidebarRoutesForRole(boolean authenticated, String role) {
        if (!authenticated || role == null || role.isBlank()) {
            return List.of();
        }
        return switch (role) {
            case "CITOYEN" -> List.of(
                Route.CITIZEN_DASHBOARD,
                Route.MY_REPORTS,
                Route.PUBLIC_MAP,
                Route.CREATE_REPORT_WIZARD,
                Route.ANONYMOUS_TRACK,
                Route.NOTIFICATIONS,
                Route.PROFILE
            );
            case "AGENT" -> List.of(
                Route.AGENT_DASHBOARD,
                Route.SERVICE_REPORTS,
                Route.INTERVENTIONS,
                Route.SERVICE_STATS,
                Route.NOTIFICATIONS,
                Route.PROFILE
            );
            case "ADMINISTRATEUR" -> List.of(
                Route.ADMIN_DASHBOARD,
                Route.ALL_REPORTS,
                Route.ASSIGNMENTS,
                Route.CONTESTATIONS,
                Route.SERVICES_MGMT,
                Route.AGENTS_MGMT,
                Route.ZONES_MGMT,
                Route.GLOBAL_STATS,
                Route.NOTIFICATIONS,
                Route.PROFILE
            );
            default -> List.of();
        };
    }

    public static boolean isQuickReportVisible(boolean authenticated, String role) {
        return authenticated && "CITOYEN".equals(role);
    }

    public static String bodyLayoutClass(ShellLayoutMode mode) {
        return mode == ShellLayoutMode.AUTHENTICATED
            ? "civitrack-layout-authenticated"
            : "civitrack-layout-public";
    }
}
