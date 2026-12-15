package tn.civitrack.client;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import tn.civitrack.config.AppConfig;
import tn.civitrack.model.GeoLookupResponse;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Notification;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.session.SessionContext;

public class CiviTrackApiClient {
    private final HttpClient http;
    private final ObjectMapper mapper;
    private final String baseUrl;

    public CiviTrackApiClient() {
        this(AppConfig.getBackendBaseUrl());
    }

    public CiviTrackApiClient(String baseUrl) {
        this.baseUrl = baseUrl;
        this.http = HttpClient.newBuilder()
            .connectTimeout(AppConfig.getHttpTimeout())
            .build();
        this.mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    public CompletableFuture<Map<String, Object>> getDatabaseModeAsync() {
        return getAsync("/api/system/db-mode", new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> loginAsync(String email, String password) {
        return postAsync("/api/auth/login", Map.of("email", email, "password", password), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> registerCitoyenAsync(Map<String, Object> payload) {
        return postAsync("/api/auth/register", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getProfileAsync() {
        return getAsync("/api/auth/me", new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> logoutAsync() {
        return postAsync("/api/auth/logout", Map.of(), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> updateProfileAsync(Map<String, Object> payload) {
        return postAsync("/api/auth/profile", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> changePasswordAsync(String currentPassword, String newPassword) {
        return postAsync("/api/auth/password", Map.of("currentPassword", currentPassword, "newPassword", newPassword), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getActiveQuestionnaireAsync() {
        return getAsync("/api/questionnaire/active", new TypeReference<>() {});
    }

    public CompletableFuture<List<Signalement>> getPublicSignalementsAsync() {
        return getAsync("/api/signalements/public", new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getSignalementDetailAsync(long idSignalement) {
        return getAsync("/api/signalements/detail?idSignalement=" + idSignalement, new TypeReference<>() {});
    }

    public CompletableFuture<List<Signalement>> getMySignalementsAsync() {
        return getAsync("/api/signalements/mine", new TypeReference<>() {});
    }

    public CompletableFuture<List<Signalement>> getServiceSignalementsAsync() {
        return getAsync("/api/signalements/service", new TypeReference<>() {});
    }

    public CompletableFuture<List<Signalement>> getAllSignalementsAdminAsync() {
        return getAsync("/api/admin/signalements", new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> createSignalementAsync(Map<String, Object> payload) {
        return postAsync("/api/signalements", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> trackAnonymousAsync(String reference, String codeSuivi) {
        // POST body only: secret code is never put in URL
        return postAsync("/api/signalements/suivi-anonyme", Map.of("reference", reference, "codeSuivi", codeSuivi), new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> linkAnonymousAsync(String reference, String codeSuivi) {
        return postAsync("/api/signalements/lier-anonyme", Map.of("reference", reference, "codeSuivi", codeSuivi), new TypeReference<>() {});
    }

    public CompletableFuture<List<HistoriqueStatut>> getHistoriqueAsync(long idSignalement) {
        return getAsync("/api/signalements/historique?idSignalement=" + idSignalement, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> confirmerSignalementAsync(long idSignalement, String commentaire) {
        return postAsync("/api/signalements/confirmer", Map.of("idSignalement", idSignalement, "commentaire", commentaire != null ? commentaire : ""), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> commenterSignalementAsync(long idSignalement, String contenu) {
        return postAsync("/api/signalements/commenter", Map.of("idSignalement", idSignalement, "contenu", contenu), new TypeReference<>() {});
    }

    public CompletableFuture<Contestation> creerContestationAsync(long idSignalement, String motif) {
        return postAsync("/api/contestations", Map.of("idSignalement", idSignalement, "motif", motif), new TypeReference<>() {});
    }

    public CompletableFuture<List<Intervention>> getServiceInterventionsAsync() {
        return getAsync("/api/interventions/service", new TypeReference<>() {});
    }

    public CompletableFuture<List<Intervention>> getInterventionsBySignalementAsync(long idSignalement) {
        return getAsync("/api/interventions/signalement?idSignalement=" + idSignalement, new TypeReference<>() {});
    }

    public CompletableFuture<Intervention> programmerInterventionAsync(Map<String, Object> payload) {
        return postAsync("/api/interventions", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> actionInterventionAsync(Map<String, Object> payload) {
        return postAsync("/api/interventions/action", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> validerSignalementAdminAsync(long idSignalement, String priorite, String commentaire) {
        return postAsync("/api/admin/valider", Map.of(
            "idSignalement", idSignalement,
            "priorite", priorite,
            "commentaire", commentaire != null ? commentaire : ""
        ), new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> resoudreSignalementAdminAsync(long idSignalement, String commentaire) {
        return postAsync("/api/admin/resoudre", Map.of(
            "idSignalement", idSignalement,
            "commentaire", commentaire != null ? commentaire : ""
        ), new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> rejeterSignalementAdminAsync(long idSignalement, String motif) {
        return postAsync("/api/admin/rejeter", Map.of(
            "idSignalement", idSignalement,
            "motif", motif != null ? motif : ""
        ), new TypeReference<>() {});
    }

    public CompletableFuture<Signalement> marquerDoublonAdminAsync(long idSignalement, long idOriginal, String commentaire) {
        return postAsync("/api/admin/doublon", Map.of(
            "idSignalement", idSignalement,
            "idOriginal", idOriginal,
            "commentaire", commentaire != null ? commentaire : ""
        ), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getAgentStatsAsync() {
        return getAsync("/api/agent/stats", new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> affecterServiceAdminAsync(long idSignalement, long idService, String commentaire) {
        return postAsync("/api/admin/affecter", Map.of(
            "idSignalement", idSignalement,
            "idService", idService,
            "commentaire", commentaire != null ? commentaire : ""
        ), new TypeReference<>() {});
    }

    public CompletableFuture<List<Contestation>> getContestationsAdminAsync() {
        return getAsync("/api/admin/contestations", new TypeReference<>() {});
    }

    public CompletableFuture<Contestation> deciderContestationAdminAsync(long idContestation, boolean accepter, String decision) {
        return postAsync("/api/admin/contestations/decision", Map.of(
            "idContestation", idContestation,
            "accepter", accepter,
            "decision", decision
        ), new TypeReference<>() {});
    }

    public CompletableFuture<List<Agent>> getAgentsAdminAsync() {
        return getAsync("/api/admin/agents", new TypeReference<>() {});
    }

    public CompletableFuture<Agent> createAgentAdminAsync(Map<String, Object> payload) {
        return postAsync("/api/admin/agents/create", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> toggleAgentAdminAsync(long idAgent, boolean actif) {
        return postAsync("/api/admin/agents/toggle", Map.of("idAgent", idAgent, "actif", actif), new TypeReference<>() {});
    }

    public CompletableFuture<List<Service>> getServicesAsync() {
        return getAsync("/api/services", new TypeReference<>() {});
    }

    public CompletableFuture<Service> createServiceAdminAsync(Map<String, Object> payload) {
        return postAsync("/api/admin/services", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Service> updateServiceAdminAsync(Map<String, Object> payload) {
        return postAsync("/api/admin/services/update", payload, new TypeReference<>() {});
    }

    public CompletableFuture<Service> toggleServiceAdminAsync(long idService, boolean actif) {
        return postAsync("/api/admin/services/toggle", Map.of("idService", idService, "actif", actif), new TypeReference<>() {});
    }

    public CompletableFuture<Service> updateServiceCompetencesAdminAsync(long idService, List<String> competences) {
        return postAsync("/api/admin/services/competences", Map.of("idService", idService, "competences", competences), new TypeReference<>() {});
    }

    public CompletableFuture<Service> updateServiceZonesAdminAsync(long idService, List<Long> zoneIds) {
        return postAsync("/api/admin/services/zones", Map.of("idService", idService, "zoneIds", zoneIds), new TypeReference<>() {});
    }

    public CompletableFuture<List<ZoneGeographique>> getZonesAsync() {
        return getAsync("/api/zones", new TypeReference<>() {});
    }

    public CompletableFuture<ZoneGeographique> createZoneAdminAsync(Map<String, Object> payload) {
        return postAsync("/api/admin/zones", payload, new TypeReference<>() {});
    }

    public CompletableFuture<List<Notification>> getNotificationsAsync() {
        return getAsync("/api/notifications", new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> marquerNotificationLueAsync(long idNotification) {
        return postAsync("/api/notifications/lire", Map.of("idNotification", idNotification), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> marquerToutesNotificationsLuesAsync() {
        return postAsync("/api/notifications/lire-tous", Map.of(), new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> uploadPieceJointeAsync(Map<String, Object> payload) {
        return postAsync("/api/pieces-jointes/upload", payload, new TypeReference<>() {});
    }

    public CompletableFuture<List<Map<String, Object>>> listPiecesJointesAsync(long idSignalement) {
        return getAsync("/api/pieces-jointes/list?idSignalement=" + idSignalement, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getPieceJointeContentAsync(long idPieceJointe) {
        return getAsync("/api/pieces-jointes/content?idPieceJointe=" + idPieceJointe, new TypeReference<>() {});
    }

    public CompletableFuture<Map<String, Object>> getAdminStatsAsync() {
        return getAsync("/api/admin/stats", new TypeReference<>() {});
    }

    public CompletableFuture<GeoLookupResponse> geoAutocompleteAsync(String text, Double lat, Double lng, Integer limit) {
        StringBuilder sb = new StringBuilder("/api/geo/autocomplete?text=")
            .append(URLEncoder.encode(text != null ? text : "", StandardCharsets.UTF_8));
        if (lat != null && lng != null) {
            sb.append("&lat=").append(lat).append("&lng=").append(lng);
        }
        if (limit != null) {
            sb.append("&limit=").append(limit);
        }
        return getAsync(sb.toString(), new TypeReference<>() {});
    }

    public CompletableFuture<GeoLookupResponse> geoGeocodeAsync(String text, Integer limit) {
        StringBuilder sb = new StringBuilder("/api/geo/geocode?text=")
            .append(URLEncoder.encode(text != null ? text : "", StandardCharsets.UTF_8));
        if (limit != null) {
            sb.append("&limit=").append(limit);
        }
        return getAsync(sb.toString(), new TypeReference<>() {});
    }

    public CompletableFuture<GeoLookupResponse> geoReverseAsync(double lat, double lng) {
        return getAsync("/api/geo/reverse?lat=" + lat + "&lng=" + lng, new TypeReference<>() {});
    }

    private <T> CompletableFuture<T> getAsync(String path, TypeReference<T> typeRef) {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
            .uri(URI.create(baseUrl + path))
            .timeout(AppConfig.getHttpTimeout())
            .GET();
        attachAuth(builder);
        return executeAsync(builder.build(), typeRef);
    }

    private <T> CompletableFuture<T> postAsync(String path, Object body, TypeReference<T> typeRef) {
        try {
            String json = mapper.writeValueAsString(body);
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + path))
                .timeout(AppConfig.getHttpTimeout())
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(json));
            attachAuth(builder);
            return executeAsync(builder.build(), typeRef);
        } catch (Exception e) {
            return CompletableFuture.failedFuture(new ApiException(0, "Erreur de sérialisation requête"));
        }
    }

    private void attachAuth(HttpRequest.Builder builder) {
        String token = SessionContext.getInstance().getToken();
        if (token != null && !token.isBlank()) {
            builder.header("Authorization", "Bearer " + token);
        }
    }

    private <T> CompletableFuture<T> executeAsync(HttpRequest req, TypeReference<T> typeRef) {
        return http.sendAsync(req, HttpResponse.BodyHandlers.ofString())
            .thenApply(res -> {
                if (res.statusCode() >= 200 && res.statusCode() < 300) {
                    try {
                        return mapper.readValue(res.body(), typeRef);
                    } catch (Exception e) {
                        throw new ApiException(res.statusCode(), "Réponse JSON invalide");
                    }
                }
                String message = "Erreur HTTP " + res.statusCode();
                try {
                    Map<String, Object> err = mapper.readValue(res.body(), new TypeReference<>() {});
                    if (err.containsKey("error")) {
                        message = String.valueOf(err.get("error"));
                    }
                } catch (Exception ignored) {
                }
                throw new ApiException(res.statusCode(), message);
            });
    }
}
