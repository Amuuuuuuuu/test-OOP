package tn.civitrack.presentation.hybrid;

import java.util.Locale;
import java.util.Map;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public final class StitchRouteMapper {
    private StitchRouteMapper() {}

    public static Route resolve(String rawRoute, Map<String, Object> params) {
        if (rawRoute == null || rawRoute.isBlank()) {
            return null;
        }
        String clean = rawRoute.trim();
        if (clean.startsWith("#")) {
            clean = clean.substring(1);
        }
        int queryIdx = clean.indexOf('?');
        String queryPart = queryIdx >= 0 ? clean.substring(queryIdx + 1) : "";
        String path = (queryIdx >= 0 ? clean.substring(0, queryIdx) : clean).toLowerCase(Locale.ROOT);

        SessionContext ctx = SessionContext.getInstance();
        if (params != null && !params.isEmpty()) {
            ctx.setNavigationParams(params);
            applySelectionParams(params, ctx);
        } else if (!queryPart.isBlank()) {
            ctx.setNavigationParams(Map.of("query", queryPart));
        } else {
            ctx.setNavigationParams(Map.of());
        }

        // Dynamic detail paths like /public/reports/CT-2026-00125
        if (path.startsWith("/public/reports/")) {
            extractTailRef(rawRoute, "/public/reports/", ctx);
            return Route.PUBLIC_REPORT_DETAIL;
        }
        if (path.startsWith("/citizen/reports/")) {
            String tail = path.substring("/citizen/reports/".length());
            if ("new".equals(tail)) return Route.CREATE_REPORT_WIZARD;
            extractTailRef(rawRoute, "/citizen/reports/", ctx);
            return Route.CITIZEN_REPORT_DETAIL;
        }
        if (path.startsWith("/agent/interventions/")) {
            extractTailRef(rawRoute, "/agent/interventions/", ctx);
            return Route.INTERVENTION_DETAIL;
        }
        if (path.startsWith("/agent/reports/")) {
            extractTailRef(rawRoute, "/agent/reports/", ctx);
            return Route.SERVICE_REPORTS;
        }
        if (path.startsWith("/admin/reports/")) {
            extractTailRef(rawRoute, "/admin/reports/", ctx);
            return Route.ALL_REPORTS;
        }

        return switch (path) {
            case "/login" -> Route.LOGIN;
            case "/register" -> Route.REGISTER;
            case "/public/map", "/citizen/map" -> Route.PUBLIC_MAP;
            case "/public/reports/detail" -> Route.PUBLIC_REPORT_DETAIL;
            case "/public/track", "/public/tracking" -> Route.ANONYMOUS_TRACK;
            case "/reports/new", "/citizen/reports/new" -> Route.CREATE_REPORT_WIZARD;

            case "/citizen/dashboard" -> Route.CITIZEN_DASHBOARD;
            case "/citizen/reports" -> Route.MY_REPORTS;
            case "/citizen/reports/detail" -> Route.CITIZEN_REPORT_DETAIL;

            case "/agent/dashboard" -> Route.AGENT_DASHBOARD;
            case "/agent/reports" -> Route.SERVICE_REPORTS;
            case "/agent/interventions" -> Route.INTERVENTIONS;
            case "/agent/interventions/detail" -> Route.INTERVENTION_DETAIL;
            case "/agent/statistics" -> Route.SERVICE_STATS;

            case "/admin/dashboard" -> Route.ADMIN_DASHBOARD;
            case "/admin/reports" -> Route.ALL_REPORTS;
            case "/admin/validation" -> {
                ctx.setNavigationParams(Map.of("tab", "validation"));
                yield Route.ALL_REPORTS;
            }
            case "/admin/assignments" -> Route.ASSIGNMENTS;
            case "/admin/contestations", "/admin/disputes" -> Route.CONTESTATIONS;
            case "/admin/services" -> Route.SERVICES_MGMT;
            case "/admin/agents" -> Route.AGENTS_MGMT;
            case "/admin/zones" -> Route.ZONES_MGMT;
            case "/admin/statistics" -> Route.GLOBAL_STATS;

            case "/notifications", "/citizen/notifications", "/agent/notifications", "/admin/notifications" ->
                Route.NOTIFICATIONS;
            case "/profile", "/citizen/profile", "/citizen/settings", "/agent/profile", "/admin/profile" ->
                Route.PROFILE;
            default -> null;
        };
    }

    private static void applySelectionParams(Map<String, Object> params, SessionContext ctx) {
        Object idSig = params.get("idSignalement");
        if (idSig != null && !String.valueOf(idSig).isBlank()) {
            try {
                ctx.setSelectedSignalementId(Long.parseLong(String.valueOf(idSig)));
            } catch (NumberFormatException ignored) {
            }
        }
        Object idInt = params.get("idIntervention");
        if (idInt != null && !String.valueOf(idInt).isBlank()) {
            try {
                ctx.setSelectedInterventionId(Long.parseLong(String.valueOf(idInt)));
            } catch (NumberFormatException ignored) {
            }
        }
        Object ref = params.get("reference");
        if (ref != null && !String.valueOf(ref).isBlank()) {
            ctx.setSelectedReference(String.valueOf(ref));
        }
    }

    private static void extractTailRef(String rawRoute, String prefix, SessionContext ctx) {
        String normalized = rawRoute.startsWith("#") ? rawRoute.substring(1) : rawRoute;
        int idx = normalized.toLowerCase(Locale.ROOT).indexOf(prefix);
        if (idx >= 0) {
            String tail = normalized.substring(idx + prefix.length());
            int q = tail.indexOf('?');
            if (q >= 0) tail = tail.substring(0, q);
            if (!tail.isBlank() && !"detail".equalsIgnoreCase(tail)) {
                try {
                    long parsedId = Long.parseLong(tail);
                    if (prefix.contains("interventions")) {
                        ctx.setSelectedInterventionId(parsedId);
                    } else {
                        ctx.setSelectedSignalementId(parsedId);
                    }
                } catch (NumberFormatException e) {
                    ctx.setSelectedReference(tail);
                }
            }
        }
    }
}
