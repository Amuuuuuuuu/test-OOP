package tn.civitrack.presentation.hybrid;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import javafx.application.Platform;
import javafx.scene.web.WebEngine;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.navigation.Route;
import tn.civitrack.navigation.ShellLayoutPolicy;
import tn.civitrack.presentation.components.IconManager;
import tn.civitrack.session.SessionContext;

/**
 * Restricted, validated JavaScript-Java bridge exposed as window.civitrackHost inside WebView.
 * Never exposes JDBC/DAO objects, filesystem paths, or raw authentication tokens to JS.
 */
public class CiviTrackBridge {
    private final WebEngine webEngine;
    private final CiviTrackApiClient apiClient;
    private final ObjectMapper mapper;
    private volatile Route currentRoute = Route.PUBLIC_MAP;
    private volatile boolean disposed = false;

    public CiviTrackBridge(WebEngine webEngine, CiviTrackApiClient apiClient) {
        this.webEngine = webEngine;
        this.apiClient = apiClient;
        this.mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    public void markDisposed() {
        this.disposed = true;
    }

    public void setCurrentRoute(Route currentRoute) {
        this.currentRoute = currentRoute;
    }

    public String buildInitialContextJson() {
        try {
            return mapper.writeValueAsString(buildSessionSnapshot());
        } catch (Exception e) {
            return "{}";
        }
    }

    public String getIconPathsJson(String namesJson) {
        if (disposed || namesJson == null || namesJson.isBlank()) {
            return "{}";
        }
        try {
            java.util.List<String> names = mapper.readValue(namesJson, new TypeReference<>() {});
            return mapper.writeValueAsString(IconManager.loadPathMap(names));
        } catch (Exception e) {
            return "{}";
        }
    }

    public void navigate(String rawRoute, String paramsJson) {
        if (disposed || rawRoute == null) return;
        Map<String, Object> params = parseParams(paramsJson);

        if ("/logout".equalsIgnoreCase(rawRoute.trim()) || "#/logout".equalsIgnoreCase(rawRoute.trim())) {
            performLogout();
            return;
        }

        Route target = StitchRouteMapper.resolve(rawRoute, params);
        if (target == null) return;

        Platform.runLater(() -> {
            if (disposed) return;
            try {
                SessionContext.getInstance().navigateTo(target);
            } catch (SecurityException se) {
                SessionContext ctx = SessionContext.getInstance();
                ctx.navigateTo(ctx.isAuthenticated() ? ctx.defaultDashboardForRole() : Route.LOGIN);
            }
        });
    }

    public void dispatch(String reqId, String action, String payloadJson) {
        if (disposed || reqId == null || action == null) return;
        Map<String, Object> payload = parseParams(payloadJson);

        try {
            CompletableFuture<?> future = routeAction(action.trim(), payload);
            future.whenComplete((result, err) -> {
                if (disposed) return;
                if (err != null) {
                    Throwable cause = err.getCause() != null ? err.getCause() : err;
                    rejectJs(reqId, cause.getMessage() != null ? cause.getMessage() : "Erreur serveur");
                } else {
                    resolveJs(reqId, result);
                }
            });
        } catch (Exception ex) {
            rejectJs(reqId, ex.getMessage() != null ? ex.getMessage() : "Action non autorisée");
        }
    }

    private CompletableFuture<?> routeAction(String action, Map<String, Object> p) {
        return switch (action) {
            case "session.get" -> CompletableFuture.completedFuture(buildSessionSnapshot());

            case "auth.login" -> apiClient.loginAsync(str(p, "email"), str(p, "password"))
                .thenApply(this::applyAuthResponse);

            case "auth.register" -> apiClient.registerCitoyenAsync(p)
                .thenApply(this::applyAuthResponse);

            case "auth.logout" -> performLogoutAsync();

            case "auth.me" -> apiClient.getProfileAsync();
            case "auth.updateProfile" -> apiClient.updateProfileAsync(p)
                .thenApply(res -> {
                    if (res != null && res.get("prenom") != null && res.get("nom") != null) {
                        String fullName = (res.get("prenom") + " " + res.get("nom")).trim();
                        Platform.runLater(() -> SessionContext.getInstance().setDisplayName(fullName));
                    }
                    return res;
                });
            case "auth.changePassword" -> apiClient.changePasswordAsync(str(p, "currentPassword"), str(p, "newPassword"));

            case "questionnaire.active" -> apiClient.getActiveQuestionnaireAsync();
            case "zones.list" -> apiClient.getZonesAsync();
            case "services.list" -> apiClient.getServicesAsync();

            case "signalements.public" -> apiClient.getPublicSignalementsAsync();
            case "signalements.mine" -> apiClient.getMySignalementsAsync();
            case "signalements.service" -> apiClient.getServiceSignalementsAsync();
            case "signalements.admin" -> apiClient.getAllSignalementsAdminAsync();
            case "signalements.detail" -> apiClient.getSignalementDetailAsync(reqLong(p, "idSignalement"));
            case "signalements.create" -> apiClient.createSignalementAsync(p);
            case "signalements.trackAnonymous" ->
                apiClient.trackAnonymousAsync(str(p, "reference"), str(p, "codeSuivi"));
            case "signalements.linkAnonymous" ->
                apiClient.linkAnonymousAsync(str(p, "reference"), str(p, "codeSuivi"));
            case "signalements.historique" -> apiClient.getHistoriqueAsync(reqLong(p, "idSignalement"));
            case "signalements.confirmer" ->
                apiClient.confirmerSignalementAsync(reqLong(p, "idSignalement"), str(p, "commentaire"));
            case "signalements.commenter" ->
                apiClient.commenterSignalementAsync(reqLong(p, "idSignalement"), str(p, "contenu"));

            case "interventions.service" -> apiClient.getServiceInterventionsAsync();
            case "interventions.bySignalement" ->
                apiClient.getInterventionsBySignalementAsync(reqLong(p, "idSignalement"));
            case "interventions.programmer" -> apiClient.programmerInterventionAsync(p);
            case "interventions.action" -> apiClient.actionInterventionAsync(p);

            case "contestations.create" ->
                apiClient.creerContestationAsync(reqLong(p, "idSignalement"), str(p, "motif"));
            case "contestations.admin" -> apiClient.getContestationsAdminAsync();
            case "contestations.decision" -> apiClient.deciderContestationAdminAsync(
                reqLong(p, "idContestation"),
                Boolean.TRUE.equals(p.get("accepter")),
                str(p, "decision")
            );

            case "agent.stats" -> apiClient.getAgentStatsAsync();

            case "admin.stats" -> apiClient.getAdminStatsAsync();
            case "admin.valider" -> apiClient.validerSignalementAdminAsync(
                reqLong(p, "idSignalement"),
                str(p, "priorite"),
                str(p, "commentaire")
            );
            case "admin.rejeter" -> apiClient.rejeterSignalementAdminAsync(
                reqLong(p, "idSignalement"),
                str(p, "motif")
            );
            case "admin.doublon" -> apiClient.marquerDoublonAdminAsync(
                reqLong(p, "idSignalement"),
                reqLong(p, "idOriginal"),
                str(p, "commentaire")
            );
            case "admin.resoudre" -> apiClient.resoudreSignalementAdminAsync(
                reqLong(p, "idSignalement"),
                str(p, "commentaire")
            );
            case "admin.affecter" -> apiClient.affecterServiceAdminAsync(
                reqLong(p, "idSignalement"),
                reqLong(p, "idService"),
                str(p, "commentaire")
            );
            case "admin.agents" -> apiClient.getAgentsAdminAsync();
            case "admin.agents.create" -> apiClient.createAgentAdminAsync(p);
            case "admin.agents.toggle" -> apiClient.toggleAgentAdminAsync(
                reqLong(p, "idAgent"),
                Boolean.TRUE.equals(p.get("actif"))
            );
            case "admin.services.create" -> apiClient.createServiceAdminAsync(p);
            case "admin.services.update" -> apiClient.updateServiceAdminAsync(p);
            case "admin.services.toggle" -> apiClient.toggleServiceAdminAsync(
                reqLong(p, "idService"),
                Boolean.TRUE.equals(p.get("actif"))
            );
            case "admin.services.competences" -> {
                @SuppressWarnings("unchecked")
                java.util.List<String> comps = p.get("competences") instanceof java.util.List<?> l
                    ? l.stream().map(String::valueOf).toList()
                    : java.util.List.of();
                yield apiClient.updateServiceCompetencesAdminAsync(reqLong(p, "idService"), comps);
            }
            case "admin.services.zones" -> {
                @SuppressWarnings("unchecked")
                java.util.List<Long> zids = p.get("zoneIds") instanceof java.util.List<?> l
                    ? l.stream().map(v -> Long.parseLong(String.valueOf(v))).toList()
                    : java.util.List.of();
                yield apiClient.updateServiceZonesAdminAsync(reqLong(p, "idService"), zids);
            }
            case "admin.zones.create" -> apiClient.createZoneAdminAsync(p);

            case "notifications.list" -> apiClient.getNotificationsAsync();
            case "notifications.markRead" ->
                apiClient.marquerNotificationLueAsync(reqLong(p, "idNotification"));
            case "notifications.markAllRead" ->
                apiClient.marquerToutesNotificationsLuesAsync();

            case "piecesJointes.upload" -> apiClient.uploadPieceJointeAsync(p);
            case "piecesJointes.list" -> apiClient.listPiecesJointesAsync(reqLong(p, "idSignalement"));
            case "piecesJointes.content" -> apiClient.getPieceJointeContentAsync(reqLong(p, "idPieceJointe"));

            case "geo.autocomplete" -> apiClient.geoAutocompleteAsync(
                str(p, "text"),
                optDouble(p, "lat"),
                optDouble(p, "lng"),
                optInt(p, "limit")
            );
            case "geo.geocode" -> apiClient.geoGeocodeAsync(
                str(p, "text"),
                optInt(p, "limit")
            );
            case "geo.reverse" -> apiClient.geoReverseAsync(
                reqDouble(p, "lat"),
                reqDouble(p, "lng")
            );

            default -> throw new SecurityException("Action bridge inconnue : " + action);
        };
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> applyAuthResponse(Map<String, Object> res) {
        String token = String.valueOf(res.get("token"));
        String role = String.valueOf(res.get("role"));
        Map<String, Object> user = (Map<String, Object>) res.get("user");
        long id = Long.parseLong(String.valueOf(user.get("id")));
        String displayName = user.get("prenom") + " " + user.get("nom");
        String email = user.get("email") != null ? String.valueOf(user.get("email")) : "";

        CompletableFuture<Void> uiUpdated = new CompletableFuture<>();
        Platform.runLater(() -> {
            try {
                SessionContext.getInstance().setAuthenticated(token, id, role, displayName, email);
                uiUpdated.complete(null);
            } catch (Exception e) {
                uiUpdated.completeExceptionally(e);
            }
        });
        uiUpdated.join();

        Map<String, Object> safeResult = new HashMap<>();
        safeResult.put("authenticated", true);
        safeResult.put("role", role);
        safeResult.put("user", user);
        safeResult.put("defaultRoute", SessionContext.getInstance().defaultDashboardForRole().getRoutePath());
        return safeResult;
    }

    private CompletableFuture<Map<String, Object>> performLogoutAsync() {
        return apiClient.logoutAsync()
            .handle((ok, err) -> {
                Platform.runLater(() -> {
                    SessionContext.getInstance().clear();
                    SessionContext.getInstance().navigateTo(Route.PUBLIC_MAP);
                });
                return Map.of("authenticated", false);
            });
    }

    private void performLogout() {
        performLogoutAsync();
    }

    private Map<String, Object> buildSessionSnapshot() {
        SessionContext ctx = SessionContext.getInstance();
        ShellLayoutPolicy.ShellLayoutMode layoutMode = ShellLayoutPolicy.resolveLayoutMode(
            ctx.isAuthenticated(),
            ctx.getRole(),
            currentRoute
        );
        Map<String, Object> snap = new HashMap<>();
        snap.put("authenticated", ctx.isAuthenticated());
        snap.put("role", ctx.getRole());
        snap.put("layoutMode", layoutMode.name());
        snap.put("userId", ctx.getUserId());
        snap.put("displayName", ctx.getDisplayName());
        snap.put("email", ctx.getEmail());
        snap.put("selectedSignalementId", ctx.getSelectedSignalementId());
        snap.put("selectedInterventionId", ctx.getSelectedInterventionId());
        snap.put("selectedReference", ctx.getSelectedReference());
        snap.put("navigationParams", ctx.getNavigationParams());
        return snap;
    }

    private Map<String, Object> parseParams(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return mapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Map.of();
        }
    }

    private String str(Map<String, Object> map, String key) {
        Object val = map.get(key);
        return val == null ? null : String.valueOf(val);
    }

    private long reqLong(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null || String.valueOf(val).isBlank()) {
            throw new IllegalArgumentException("Paramètre requis : " + key);
        }
        return Long.parseLong(String.valueOf(val));
    }

    private double reqDouble(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null || String.valueOf(val).isBlank()) {
            throw new IllegalArgumentException("Paramètre requis : " + key);
        }
        return Double.parseDouble(String.valueOf(val));
    }

    private Double optDouble(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null || String.valueOf(val).isBlank()) return null;
        return Double.parseDouble(String.valueOf(val));
    }

    private Integer optInt(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null || String.valueOf(val).isBlank()) return null;
        return Integer.parseInt(String.valueOf(val));
    }

    private void resolveJs(String reqId, Object result) {
        try {
            String dataJson = result == null ? "null" : mapper.writeValueAsString(result);
            String reqLit = mapper.writeValueAsString(reqId);
            String dataLit = mapper.writeValueAsString(dataJson);
            Platform.runLater(() -> {
                if (!disposed) {
                    webEngine.executeScript("window.__civitrackResolve(" + reqLit + "," + dataLit + ");");
                }
            });
        } catch (Exception e) {
            rejectJs(reqId, "Erreur de sérialisation réponse");
        }
    }

    private void rejectJs(String reqId, String message) {
        try {
            String reqLit = mapper.writeValueAsString(reqId);
            String msgLit = mapper.writeValueAsString(message != null ? message : "Erreur");
            Platform.runLater(() -> {
                if (!disposed) {
                    webEngine.executeScript("window.__civitrackReject(" + reqLit + "," + msgLit + ");");
                }
            });
        } catch (Exception ignored) {
        }
    }
}
